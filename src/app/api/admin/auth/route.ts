import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@/lib/settings-store";
import { checkRateLimit, timingSafeEqualStr } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const rl = await checkRateLimit(`admin_auth:${ip}`, 10, 900);
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: "تعداد تلاش‌های ناموفق زیاد است؛ ۱۵ دقیقه دیگر تلاش کنید." },
        { status: 429 }
      );
    }

    const body = (await req.json()) as { password?: string };
    const settings = await getSettings();
    const ok = timingSafeEqualStr(
      (body.password || "").trim(),
      settings.adminPassword
    );
    if (!ok) {
      return NextResponse.json(
        { ok: false, error: "رمز عبور اشتباه است" },
        { status: 401 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "خطا در بررسی رمز عبور" },
      { status: 500 }
    );
  }
}
