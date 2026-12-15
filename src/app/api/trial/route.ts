import { NextRequest, NextResponse } from "next/server";
import {
  findExistingTrial,
  getResellerById,
  recordTrial,
} from "@/lib/platform-store";
import { provisionTrialUser } from "@/lib/pasarguard";
import { checkRateLimit } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      resellerId?: string | null;
    };

    const resellerId = body.resellerId ? String(body.resellerId) : null;
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const deviceLock = req.cookies.get("at_trial_lock")?.value || "";

    const rl = await checkRateLimit(`trial_ip:${ip}`, 5, 3600);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "شما قبلاً تست رایگان ۲۴ ساعته دریافت کرده‌اید." },
        { status: 429 }
      );
    }

    const existing = await findExistingTrial(deviceLock, ip, resellerId);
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
      if (!reseller || !reseller.isActive) {
        return NextResponse.json(
          { error: "فروشگاه غیرفعال است." },
          { status: 403 }
        );
      }
      if (!reseller.trialEnabled) {
        return NextResponse.json(
          { error: "تست رایگان در این فروشگاه غیرفعال است." },
          { status: 403 }
        );
      }
      resellerSlug = reseller.slug;
    }

    const anonymousTag =
      deviceLock || Math.random().toString(36).slice(2, 8);
    const pg = await provisionTrialUser(anonymousTag, resellerSlug);
    if (!pg.synced || !pg.subscriptionUrl) {
      return NextResponse.json(
        { error: pg.error || "خطا در اتصال به پنل برای ساخت اشتراک تستی." },
        { status: 502 }
      );
    }

    const trial = await recordTrial({
      resellerId,
      phone: anonymousTag,
      ipAddress: ip,
      subscriptionUrl: pg.subscriptionUrl,
      pasarguardUsername: pg.username || `trial_${anonymousTag}`,
      expiresAt:
        pg.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });

    const res = NextResponse.json({ trial, mockMode: pg.mockMode }, { status: 201 });
    res.cookies.set("at_trial_lock", anonymousTag, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "خطا در ساخت تست رایگان." },
      { status: 500 }
    );
  }
}
