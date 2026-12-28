import { NextRequest, NextResponse } from "next/server";
import { getEnvVar } from "@/lib/env";
import { getSettings } from "@/lib/settings-store";
import { parseChatIds } from "@/lib/telegram";

export async function POST(req: NextRequest) {
  const adminPassHeader = req.headers.get("x-admin-password");
  const settings = await getSettings();
  if (adminPassHeader !== settings.adminPassword) {
    return NextResponse.json({ ok: false, error: "دسترسی غیرمجاز" }, { status: 401 });
  }

  const token = await getEnvVar("TELEGRAM_BOT_TOKEN");
  const rawChatIds = await getEnvVar("TELEGRAM_ADMIN_CHAT_ID");
  const chatIds = parseChatIds(rawChatIds);
  if (!token || chatIds.length === 0) {
    return NextResponse.json(
      { ok: false, error: "توکن یا چت‌آیدی تلگرام تنظیم نشده است" },
      { status: 400 }
    );
  }

  try {
    const results = await Promise.allSettled(
      chatIds.map((targetChatId) =>
        fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: targetChatId,
            text: "✅ تست اتصال ربات anotherthing از پنل موبایل موفقیت‌آمیز بود!",
          }),
        })
      )
    );
    const sentCount = results.filter(
      (r) => r.status === "fulfilled" && r.value.ok
    ).length;
    if (sentCount === 0) {
      return NextResponse.json({ ok: false, error: "خطای API تلگرام" }, { status: 502 });
    }
    return NextResponse.json({ ok: true, sentCount, totalCount: chatIds.length });
  } catch {
    return NextResponse.json({ ok: false, error: "خطا در ارسال پیام" }, { status: 500 });
  }
}
