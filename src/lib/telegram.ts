import {
  getOrderTelegramMessages,
  saveOrderTelegramMessages,
  type TelegramMessageRef,
  type VpnOrder,
} from "./orders-store";
import { formatIranDateTime, formatToman, toPersianDigits } from "./format";
import { getEnvVar } from "./env";

export function parseChatIds(raw?: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[\s,;]+/)) {
    const clean = part.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function isAuthorizedTelegramAdmin(
  userId: number | string,
  rawChatIds?: string | null
): boolean {
  const idStr = String(userId).trim();
  if (!idStr) return false;
  return parseChatIds(rawChatIds).includes(idStr);
}

/**
 * Authorizes Telegram inline button clicks for:
 * 1. Direct personal numeric IDs listed in rawChatIds (comma-separated) or extraUserIds.
 * 2. Group/Supergroup chats (negative ID starting with `-`) listed in rawChatIds,
 *    verifying via getChatMember that the clicker is a creator or administrator.
 */
export async function verifyTelegramAdminAccess(
  token: string,
  userId: number | string,
  rawChatIds?: string | null,
  messageChatId?: number | string | null,
  extraUserIds?: string | null
): Promise<boolean> {
  const userStr = String(userId).trim();
  if (!userStr) return false;

  const allowedIds = parseChatIds(rawChatIds);
  if (allowedIds.includes(userStr)) return true;

  if (extraUserIds && parseChatIds(extraUserIds).includes(userStr)) {
    return true;
  }

  const msgChatStr = messageChatId !== undefined && messageChatId !== null
    ? String(messageChatId).trim()
    : "";
  if (
    msgChatStr.startsWith("-") &&
    allowedIds.includes(msgChatStr)
  ) {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getChatMember?chat_id=${encodeURIComponent(msgChatStr)}&user_id=${encodeURIComponent(userStr)}`
      );
      if (!res.ok) return false;
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        result?: { status?: string };
      } | null;
      const status = data?.result?.status;
      return status === "creator" || status === "administrator";
    } catch {
      return false;
    }
  }

  return false;
}

export async function syncOrderTelegramMessages(
  token: string,
  orderId: string,
  statusFooter: string,
  fallbackMessage?: TelegramMessageRef
): Promise<void> {
  const saved = await getOrderTelegramMessages(orderId).catch(() => []);
  const targets: TelegramMessageRef[] = [...saved];
  if (
    fallbackMessage &&
    !targets.some(
      (t) =>
        String(t.chatId) === String(fallbackMessage.chatId) &&
        t.messageId === fallbackMessage.messageId
    )
  ) {
    targets.push(fallbackMessage);
  }

  await Promise.allSettled(
    targets.map((msg) => {
      const method = msg.isCaption ? "editMessageCaption" : "editMessageText";
      const body = msg.isCaption
        ? {
            chat_id: msg.chatId,
            message_id: msg.messageId,
            caption: statusFooter,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: [] },
          }
        : {
            chat_id: msg.chatId,
            message_id: msg.messageId,
            text: statusFooter,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: [] },
          };
      return fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    })
  );
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildOrderCaption(order: VpnOrder): string {
  const typeLabel = order.orderType === "renewal" ? "تمدید اشتراک" : "سرویس جدید";
  const iranTime = formatIranDateTime(order.createdAt);
  const lines = [
    `📥 <b>سفارش جدید ${escapeHtml(order.orderCode)}</b>`,
    `• نوع: ${typeLabel}`,
    `• پلن: ${escapeHtml(order.planName)} (${escapeHtml(order.trafficLabel)})`,
    `• مدت: ${toPersianDigits(order.durationMonths)} ماهه`,
    `• مبلغ: <b>${formatToman(order.amountToman)} تومان</b>`,
  ];
  if (iranTime) {
    lines.push(`• زمان (ایران): ${iranTime}`);
  }
  if (order.existingSubCode) {
    lines.push(`• کد اشتراک قبلی: <code>${escapeHtml(order.existingSubCode)}</code>`);
  }
  if (order.customerContact) {
    lines.push(`• ارتباط مشتری: ${escapeHtml(order.customerContact)}`);
  }
  if (order.referralCodeUsed) {
    lines.push(
      `🎁 <b>رفرال:</b> دعوت‌شده با کد <code>${escapeHtml(order.referralCodeUsed)}</code> (هدیه ۱۵ روز پس از تایید)`
    );
  }
  return lines.join("\n");
}

function buildOrderInlineKeyboard(orderId: string) {
  return {
    inline_keyboard: [
      [
        {
          text: "✅ تایید و ساخت اشتراک",
          callback_data: `order:approve:${orderId}`,
        },
        {
          text: "❌ رد سفارش",
          callback_data: `order:reject:${orderId}`,
        },
      ],
    ],
  };
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string } | null {
  const match = /^data:(image\/(jpeg|jpg|png|webp));base64,(.+)$/i.exec(dataUrl);
  if (!match) return null;
  const mime = match[1];
  const ext = match[2] === "jpeg" ? "jpg" : match[2];
  const bin = atob(match[3]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: mime }), ext };
}

export async function notifyAdminNewOrder(
  order: VpnOrder,
  customCreds?: { token?: string; chatId?: string }
): Promise<{ ok: boolean; error?: string }> {
  const token = customCreds?.token?.trim() || (await getEnvVar("TELEGRAM_BOT_TOKEN"));
  const rawChatIds =
    customCreds?.chatId?.trim() || (await getEnvVar("TELEGRAM_ADMIN_CHAT_ID"));
  const chatIds = parseChatIds(rawChatIds);

  if (!token || chatIds.length === 0) {
    return { ok: false, error: "Telegram credentials missing" };
  }

  const caption = buildOrderCaption(order);
  const replyMarkup = buildOrderInlineKeyboard(order.id);
  const parsed = dataUrlToBlob(order.receiptDataUrl);

  const sentRefs: TelegramMessageRef[] = [];
  let lastError: string | undefined;

  await Promise.allSettled(
    chatIds.map(async (targetChatId) => {
      try {
        if (parsed) {
          const form = new FormData();
          form.append("chat_id", targetChatId);
          form.append("photo", parsed.blob, `receipt-${order.orderCode}.${parsed.ext}`);
          form.append("caption", caption);
          form.append("parse_mode", "HTML");
          form.append("reply_markup", JSON.stringify(replyMarkup));

          const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
            method: "POST",
            body: form,
          });
          if (res.ok) {
            const json = (await res.json().catch(() => null)) as {
              result?: { message_id?: number };
            } | null;
            if (typeof json?.result?.message_id === "number") {
              sentRefs.push({
                chatId: targetChatId,
                messageId: json.result.message_id,
                isCaption: true,
              });
            }
            return;
          }
        }

        const fallbackRes = await fetch(
          `https://api.telegram.org/bot${token}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: targetChatId,
              text: caption,
              parse_mode: "HTML",
              reply_markup: replyMarkup,
            }),
          }
        );

        if (!fallbackRes.ok) {
          lastError = await fallbackRes.text();
          return;
        }
        const json = (await fallbackRes.json().catch(() => null)) as {
          result?: { message_id?: number };
        } | null;
        if (typeof json?.result?.message_id === "number") {
          sentRefs.push({
            chatId: targetChatId,
            messageId: json.result.message_id,
            isCaption: false,
          });
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Telegram error";
      }
    })
  );

  if (sentRefs.length > 0) {
    await saveOrderTelegramMessages(order.id, sentRefs).catch(() => {});
    return { ok: true };
  }
  return { ok: false, error: lastError || "Telegram send failed" };
}

export async function notifyAdminOrderApproved(
  order: VpnOrder,
  customCreds?: { token?: string; chatId?: string },
  referralNote?: string
): Promise<void> {
  const token = customCreds?.token?.trim() || (await getEnvVar("TELEGRAM_BOT_TOKEN"));
  const rawChatIds =
    customCreds?.chatId?.trim() || (await getEnvVar("TELEGRAM_ADMIN_CHAT_ID"));
  const chatIds = parseChatIds(rawChatIds);
  if (!token || chatIds.length === 0) return;

  const iranTime = formatIranDateTime();
  const text = [
    `✅ <b>سفارش ${order.orderCode} تایید شد</b>`,
    `• پلن: ${order.planName} (${toPersianDigits(order.durationMonths)} ماهه)`,
    order.pasarguardUsername ? `• یوزر: <code>${escapeHtml(order.pasarguardUsername)}</code>` : "",
    iranTime ? `• زمان (ایران): ${iranTime}` : "",
    referralNote ? `• ${referralNote}` : "",
    order.subscriptionUrl ? `• لینک: <code>${order.subscriptionUrl}</code>` : "",
  ]
    .filter(Boolean)
    .join("\n");

  await Promise.allSettled(
    chatIds.map((targetChatId) =>
      fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: targetChatId,
          text,
          parse_mode: "HTML",
        }),
      })
    )
  );
}

export async function notifySuperAdminResellerSale(
  order: VpnOrder,
  resellerBrand: string,
  remainingBalance?: number
): Promise<void> {
  const token = await getEnvVar("TELEGRAM_BOT_TOKEN");
  const rawChatIds = await getEnvVar("TELEGRAM_ADMIN_CHAT_ID");
  const chatIds = parseChatIds(rawChatIds);
  if (!token || chatIds.length === 0) return;

  const iranTime = formatIranDateTime();
  const lines = [
    `💼 <b>فروش جدید نماینده (${escapeHtml(resellerBrand)})</b> • ${escapeHtml(order.orderCode)}`,
    `• پلن: ${escapeHtml(order.planName)} (${escapeHtml(order.trafficLabel)}) • ${toPersianDigits(order.durationMonths)} ماهه`,
    `• مبلغ فروش: ${formatToman(order.amountToman)} تومان`,
    `• سهم عمده کسرشده: <b>${formatToman(order.wholesaleToman ?? 0)} تومان</b>`,
    iranTime ? `• زمان (ایران): ${iranTime}` : "",
    order.referralCodeUsed
      ? `🎁 رفرال: کد <code>${escapeHtml(order.referralCodeUsed)}</code>`
      : "",
    typeof remainingBalance === "number"
      ? `• مانده کیف پول نماینده: ${formatToman(remainingBalance)} تومان`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  await Promise.allSettled(
    chatIds.map((targetChatId) =>
      fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: targetChatId,
          text: lines,
          parse_mode: "HTML",
        }),
      })
    )
  );
}
