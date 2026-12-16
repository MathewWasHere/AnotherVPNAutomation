import type { VpnOrder } from "./orders-store";
import { formatToman, toPersianDigits } from "./format";
import { getEnvVar } from "./env";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildOrderCaption(order: VpnOrder): string {
  const typeLabel = order.orderType === "renewal" ? "تمدید اشتراک" : "سرویس جدید";
  const lines = [
    `📥 <b>سفارش جدید ${escapeHtml(order.orderCode)}</b>`,
    `• نوع: ${typeLabel}`,
    `• پلن: ${escapeHtml(order.planName)} (${escapeHtml(order.trafficLabel)})`,
    `• مدت: ${toPersianDigits(order.durationMonths)} ماهه`,
    `• مبلغ: <b>${formatToman(order.amountToman)} تومان</b>`,
  ];
  if (order.existingSubCode) {
    lines.push(`• کد اشتراک قبلی: <code>${escapeHtml(order.existingSubCode)}</code>`);
  }
  if (order.customerContact) {
    lines.push(`• ارتباط مشتری: ${escapeHtml(order.customerContact)}`);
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
  const chatId = customCreds?.chatId?.trim() || (await getEnvVar("TELEGRAM_ADMIN_CHAT_ID"));

  if (!token || !chatId) {
    return { ok: false, error: "Telegram credentials missing" };
  }

  const caption = buildOrderCaption(order);
  const replyMarkup = buildOrderInlineKeyboard(order.id);
  const parsed = dataUrlToBlob(order.receiptDataUrl);

  try {
    if (parsed) {
      const form = new FormData();
      form.append("chat_id", chatId);
      form.append("photo", parsed.blob, `receipt-${order.orderCode}.${parsed.ext}`);
      form.append("caption", caption);
      form.append("parse_mode", "HTML");
      form.append("reply_markup", JSON.stringify(replyMarkup));

      const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
        method: "POST",
        body: form,
      });
      if (res.ok) return { ok: true };
    }

    const fallbackRes = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: caption,
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        }),
      }
    );

    if (!fallbackRes.ok) {
      const errText = await fallbackRes.text();
      return { ok: false, error: errText };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Telegram error",
    };
  }
}

export async function notifyAdminOrderApproved(
  order: VpnOrder,
  customCreds?: { token?: string; chatId?: string }
): Promise<void> {
  const token = customCreds?.token?.trim() || (await getEnvVar("TELEGRAM_BOT_TOKEN"));
  const chatId = customCreds?.chatId?.trim() || (await getEnvVar("TELEGRAM_ADMIN_CHAT_ID"));
  if (!token || !chatId) return;

  const text = [
    `✅ <b>سفارش ${order.orderCode} تایید شد</b>`,
    `• پلن: ${order.planName} (${toPersianDigits(order.durationMonths)} ماهه)`,
    order.subscriptionUrl ? `• لینک: <code>${order.subscriptionUrl}</code>` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
      }),
    });
  } catch {
    // Non-blocking notification
  }
}

export async function notifySuperAdminResellerSale(
  order: VpnOrder,
  resellerBrand: string,
  remainingBalance?: number
): Promise<void> {
  const token = await getEnvVar("TELEGRAM_BOT_TOKEN");
  const chatId = await getEnvVar("TELEGRAM_ADMIN_CHAT_ID");
  if (!token || !chatId) return;

  const lines = [
    `💼 <b>فروش جدید نماینده (${escapeHtml(resellerBrand)})</b> • ${escapeHtml(order.orderCode)}`,
    `• پلن: ${escapeHtml(order.planName)} (${escapeHtml(order.trafficLabel)}) • ${toPersianDigits(order.durationMonths)} ماهه`,
    `• مبلغ فروش: ${formatToman(order.amountToman)} تومان`,
    `• سهم عمده کسرشده: <b>${formatToman(order.wholesaleToman ?? 0)} تومان</b>`,
    typeof remainingBalance === "number"
      ? `• مانده کیف پول نماینده: ${formatToman(remainingBalance)} تومان`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines,
        parse_mode: "HTML",
      }),
    });
  } catch {
    // Non-blocking notification
  }
}
