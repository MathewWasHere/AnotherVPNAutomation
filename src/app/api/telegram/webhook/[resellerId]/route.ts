import { NextRequest, NextResponse } from "next/server";
import { getOrderById, updateOrderStatus } from "@/lib/orders-store";
import { provisionPasarguardUser } from "@/lib/pasarguard";
import {
  creditReferralReward,
  deductResellerWalletForOrder,
  getResellerById,
} from "@/lib/platform-store";
import { getSettings } from "@/lib/settings-store";
import {
  notifySuperAdminResellerSale,
  syncOrderTelegramMessages,
  verifyTelegramAdminAccess,
} from "@/lib/telegram";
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

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ resellerId: string }> }
) {
  try {
    const { resellerId } = await context.params;
    const reseller = await getResellerById(resellerId);
    if (
      !reseller ||
      !reseller.isActive ||
      !reseller.telegramBotToken ||
      !reseller.telegramChatId
    ) {
      return NextResponse.json({ ok: true });
    }

    const token = reseller.telegramBotToken.trim();
    const adminChatId = reseller.telegramChatId.trim();
    const update = (await req.json()) as TelegramUpdate;

    if (update.callback_query) {
      const cq = update.callback_query;
      const authorized = await verifyTelegramAdminAccess(
        token,
        cq.from.id,
        adminChatId,
        cq.message?.chat.id
      );
      if (!authorized) {
        await tgCall(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "شما دسترسی مدیریت این فروشگاه را ندارید.",
          show_alert: true,
        });
        return NextResponse.json({ ok: true });
      }

      const match = /^order:(approve|reject):(.+)$/.exec(cq.data || "");
      if (!match) {
        await tgCall(token, "answerCallbackQuery", { callback_query_id: cq.id });
        return NextResponse.json({ ok: true });
      }

      const action = match[1] as "approve" | "reject";
      const orderId = match[2];

      const existing = await getOrderById(orderId);
      if (!existing || existing.resellerId !== reseller.id) {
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
      let balanceAfter = reseller.walletBalance;

      if (action === "approve") {
        const wholesale = existing.wholesaleToman ?? 0;
        if (wholesale > 0) {
          const deduction = await deductResellerWalletForOrder(
            reseller.id,
            wholesale,
            existing.id,
            existing.orderCode
          );
          if (!deduction.ok) {
            await tgCall(token, "answerCallbackQuery", {
              callback_query_id: cq.id,
              text: "❌ موجودی کیف پول شما کافی نیست!",
              show_alert: true,
            });
            return NextResponse.json({ ok: true });
          }
          if (typeof deduction.balanceAfter === "number") {
            balanceAfter = deduction.balanceAfter;
          }
        }

        const pg = await provisionPasarguardUser(existing, reseller.slug);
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

      if (action === "approve") {
        await notifySuperAdminResellerSale(updated, reseller.brandName, balanceAfter);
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

        await syncOrderTelegramMessages(
          token,
          updated.id,
          statusFooter,
          {
            chatId: String(cq.message.chat.id),
            messageId: cq.message.message_id,
            isCaption: cq.message.caption !== undefined,
          }
        );
      }

      return NextResponse.json({ ok: true });
    }

    const msgText = (update.message?.text || "").trim();
    if (/^\/(id|chatid)(@\w+)?(\s|$)/i.test(msgText) && update.message) {
      const chatIdOut = String(update.message.chat.id);
      const userIdOut = update.message.from ? String(update.message.from.id) : "نامشخص";
      await tgCall(token, "sendMessage", {
        chat_id: update.message.chat.id,
        text: `🆔 <b>اطلاعات شناسه تلگرام</b>\n• Chat ID: <code>${chatIdOut}</code>\n• User ID شما: <code>${userIdOut}</code>`,
        parse_mode: "HTML",
      });
    } else if (/^\/start(@\w+)?(\s|$)/i.test(msgText) && update.message) {
      const chatIdOut = String(update.message.chat.id);
      const isGroup = chatIdOut.startsWith("-");
      await tgCall(token, "sendMessage", {
        chat_id: update.message.chat.id,
        text: isGroup
          ? `سلام! ربات مدیریت فروشگاه ${reseller.brandName} به گروه اضافه شد.\n• آیدی عددی گروه: <code>${chatIdOut}</code>\nاین آیدی را در تنظیمات تلگرام پنل نمایندگی وارد کنید.`
          : `سلام! ربات مدیریت فروشگاه ${reseller.brandName} متصل است.\n• آیدی عددی شما: <code>${chatIdOut}</code>\nفیش‌های جدید با دکمه تایید و رد همین‌جا برایتان ارسال می‌شوند.`,
        parse_mode: "HTML",
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
