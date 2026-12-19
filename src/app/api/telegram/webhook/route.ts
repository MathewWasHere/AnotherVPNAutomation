import { NextRequest, NextResponse } from "next/server";
import { getEnvVar } from "@/lib/env";
import { getOrderById, updateOrderStatus } from "@/lib/orders-store";
import { provisionPasarguardUser } from "@/lib/pasarguard";
import { creditReferralReward } from "@/lib/platform-store";
import { getSettings } from "@/lib/settings-store";
import { formatIranDateTime, formatToman, toPersianDigits } from "@/lib/format";

interface TelegramUpdate {
  callback_query?: {
    id: string;
    from: { id: number };
    data?: string;
    message?: {
      message_id: number;
      chat: { id: number };
      caption?: string;
      text?: string;
    };
  };
  message?: {
    chat: { id: number };
    from?: { id: number };
    text?: string;
  };
}

async function tgCall(token: string, method: string, body: Record<string, unknown>) {
  await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function POST(req: NextRequest) {
  try {
    const token = await getEnvVar("TELEGRAM_BOT_TOKEN");
    const adminChatId = await getEnvVar("TELEGRAM_ADMIN_CHAT_ID");
    if (!token || !adminChatId) {
      return NextResponse.json({ ok: true });
    }

    const update = (await req.json()) as TelegramUpdate;

    // Handle inline button click (Approve / Reject)
    if (update.callback_query) {
      const cq = update.callback_query;
      if (String(cq.from.id) !== String(adminChatId).trim()) {
        await tgCall(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "شما دسترسی مدیریت ندارید.",
          show_alert: true,
        });
        return NextResponse.json({ ok: true });
      }

      const data = cq.data || "";
      const match = /^order:(approve|reject):(.+)$/.exec(data);
      if (!match) {
        await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id });
        return NextResponse.json({ ok: true });
      }

      const action = match[1] as "approve" | "reject";
      const orderId = match[2];

      const existing = await getOrderById(orderId);
      if (!existing) {
        await tgCall(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "سفارش پیدا نشد.",
          show_alert: true,
        });
        return NextResponse.json({ ok: true });
      }

      if (existing.status !== "pending") {
        await tgCall(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text:
            existing.status === "approved"
              ? "این سفارش قبلاً تایید شده است."
              : "این سفارش قبلاً رد شده است.",
        });
        return NextResponse.json({ ok: true });
      }

      let pasarguardSubUrl: string | undefined;
      let pasarguardUsername: string | undefined;
      if (action === "approve") {
        const pg = await provisionPasarguardUser(existing);
        if (!pg.synced || !pg.subscriptionUrl) {
          await tgCall(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: pg.error || "خطا در اتصال به پنل اشتراک",
            show_alert: true,
          });
          return NextResponse.json({ ok: true });
        }
        pasarguardSubUrl = pg.subscriptionUrl;
        pasarguardUsername = pg.username;
      }

      const updated = await updateOrderStatus(
        orderId,
        action,
        action === "reject" ? "فیش توسط مدیریت رد شد." : undefined,
        pasarguardSubUrl,
        pasarguardUsername
      );

      if (!updated) {
        await tgCall(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "خطا در بروزرسانی سفارش",
        });
        return NextResponse.json({ ok: true });
      }

      let referralLine = "";
      if (action === "approve" && existing.referralCodeUsed) {
        const settings = await getSettings();
        const refRes = await creditReferralReward(
          existing.referralCodeUsed,
          settings.referral?.bonusDays ?? 15
        );
        if (refRes.credited) {
          referralLine =
            refRes.panelExtended && refRes.inviterUsername
              ? `🎁 رفرال: +${toPersianDigits(refRes.bonusDays)} روز به اشتراک <code>${refRes.inviterUsername}</code> اضافه شد`
              : `🎁 رفرال: کد <code>${existing.referralCodeUsed}</code> ثبت شد${refRes.error ? ` (${refRes.error})` : ""}`;
        }
      }

      await tgCall(token, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text:
          action === "approve"
            ? "✅ اشتراک ساخته و برای کاربر فعال شد!"
            : "❌ سفارش رد شد.",
      });

      if (cq.message) {
        const iranTime = formatIranDateTime();
        const statusFooter =
          action === "approve"
            ? [
                `✅ <b>تایید شد</b> • ${updated.orderCode}`,
                `• پلن: ${updated.planName} (${toPersianDigits(updated.durationMonths)} ماهه)`,
                `• مبلغ: ${formatToman(updated.amountToman)} تومان`,
                updated.pasarguardUsername
                  ? `• یوزر: <code>${updated.pasarguardUsername}</code>`
                  : "",
                iranTime ? `• زمان (ایران): ${iranTime}` : "",
                referralLine,
                updated.subscriptionUrl
                  ? `• لینک اشتراک:\n<code>${updated.subscriptionUrl}</code>`
                  : "",
              ]
                .filter(Boolean)
                .join("\n")
            : `❌ <b>رد شد</b> • ${updated.orderCode}\n• مبلغ: ${formatToman(updated.amountToman)} تومان${iranTime ? `\n• زمان (ایران): ${iranTime}` : ""}`;

        if (cq.message.caption !== undefined) {
          await tgCall(token, "editMessageCaption", {
            chat_id: cq.message.chat.id,
            message_id: cq.message.message_id,
            caption: statusFooter,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: [] },
          });
        } else {
          await tgCall(token, "editMessageText", {
            chat_id: cq.message.chat.id,
            message_id: cq.message.message_id,
            text: statusFooter,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: [] },
          });
        }
      }

      return NextResponse.json({ ok: true });
    }

    // Handle /start greeting
    if (update.message?.text?.startsWith("/start")) {
      await tgCall(token, "sendMessage", {
        chat_id: update.message.chat.id,
        text: "سلام! ربات مدیریت anotherthing آماده است. هر فیش واریزی جدید با دکمه‌های تایید و رد همین‌جا برایت ارسال می‌شود.",
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
