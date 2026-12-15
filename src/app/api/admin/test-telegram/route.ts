import { NextRequest, NextResponse } from "next/server";
import { getEnvVar } from "@/lib/env";
import { getSettings } from "@/lib/settings-store";

export async function POST(req: NextRequest) {
  const adminPassHeader = req.headers.get("x-admin-password");
  const settings = await getSettings();
  if (adminPassHeader !== settings.adminPassword) {
    return NextResponse.json({ ok: false, error: "دسترسی غیرمجاز" }, { status: 401 });
  }

  const token = await getEnvVar("TELEGRAM_BOT_TOKEN");
  const chatId = await getEnvVar("TELEGRAM_ADMIN_CHAT_ID");
  if (!token || !chatId) {
    return NextResponse.json(
      { ok: false, error: "توکن یا چت‌آیدی تلگرام تنظیم نشده است" },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: "✅ تست اتصال ربات anotherthing از پنل موبایل موفقیت‌آمیز بود!",
      }),
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: "خطای API تلگرام" }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "خطا در ارسال پیام" }, { status: 500 });
  }
}
