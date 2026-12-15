import { NextRequest, NextResponse } from "next/server";
import { isValidIranPhone, normalizeIranPhone } from "@/lib/auth";
import {
  findExistingTrial,
  getResellerById,
  recordTrial,
} from "@/lib/platform-store";
import { provisionTrialUser } from "@/lib/pasarguard";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      phone?: string;
      resellerId?: string | null;
    };
    const phone = normalizeIranPhone(body.phone || "");
    if (!isValidIranPhone(phone)) {
      return NextResponse.json(
        { error: "لطفاً شماره موبایل معتبر وارد کنید (مثلاً 09123456789)." },
        { status: 400 }
      );
    }

    const resellerId = body.resellerId ? String(body.resellerId) : null;
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";

    const existing = await findExistingTrial(phone, ip, resellerId);
    if (existing) {
      return NextResponse.json(
        {
          error: "شما قبلاً تست رایگان ۲۴ ساعته دریافت کرده‌اید.",
          existingTrial: existing,
        },
        { status: 429 }
      );
    }

    let resellerSlug: string | undefined;
    if (resellerId) {
      const reseller = await getResellerById(resellerId);
      if (reseller && !reseller.trialEnabled) {
        return NextResponse.json(
          { error: "تست رایگان در این فروشگاه غیرفعال است." },
          { status: 403 }
        );
      }
      resellerSlug = reseller?.slug;
    }

    const pg = await provisionTrialUser(phone, resellerSlug);
    if (!pg.synced || !pg.subscriptionUrl) {
      return NextResponse.json(
        { error: pg.error || "خطا در اتصال به پنل برای ساخت اشتراک تستی." },
        { status: 502 }
      );
    }

    const trial = await recordTrial({
      resellerId,
      phone,
      ipAddress: ip,
      subscriptionUrl: pg.subscriptionUrl,
      pasarguardUsername: pg.username || `trial_${phone.slice(-4)}`,
      expiresAt:
        pg.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });

    return NextResponse.json({ trial, mockMode: pg.mockMode }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "خطا در ساخت تست رایگان." },
      { status: 500 }
    );
  }
}
