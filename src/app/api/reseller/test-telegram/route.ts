import { NextRequest, NextResponse } from "next/server";
import { verifyToken, type ResellerTokenPayload } from "@/lib/auth";
import { getResellerById } from "@/lib/platform-store";

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const cookieToken = req.cookies.get("pn_reseller_token")?.value;
  const payload = await verifyToken<ResellerTokenPayload>(
    bearer || cookieToken,
    "reseller"
  );
  if (!payload) {
    return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  }

  const reseller = await getResellerById(payload.resellerId);
  if (!reseller) {
    return NextResponse.json({ error: "نماینده یافت نشد" }, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    telegramBotToken?: string;
    telegramChatId?: string;
  };
  const token = (body.telegramBotToken || reseller.telegramBotToken || "").trim();
  const chatId = (body.telegramChatId || reseller.telegramChatId || "").trim();

  if (!token || !chatId) {
    return NextResponse.json(
      { error: "لطفاً ابتدا توکن ربات و چت‌آیدی عددی را وارد کنید." },
      { status: 400 }
    );
  }

  try {
    const webhookUrl = `${req.nextUrl.origin}/api/telegram/webhook/${reseller.id}`;
    const whRes = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: webhookUrl,
        allowed_updates: ["callback_query", "message"],
      }),
    });

    const msgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: `✅ ربات فروشگاه ${reseller.brandName} با موفقیت متصل شد!\nاز این به بعد فیش‌های واریزی با دکمه‌های تایید و رد همین‌جا برایتان می‌آید.`,
      }),
    });

    if (!whRes.ok || !msgRes.ok) {
      return NextResponse.json(
        { error: "توکن یا چت‌آیدی نامعتبر است (یا ربات را /start نکرده‌اید)." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, webhookUrl });
  } catch {
    return NextResponse.json(
      { error: "خطا در ارتباط با API تلگرام" },
      { status: 500 }
    );
  }
}
