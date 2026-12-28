export type OrderStatus = "pending" | "approved" | "rejected";
export type OrderType = "new" | "renewal";

export interface VpnOrder {
  id: string;
  orderCode: string;
  resellerId?: string | null;
  customerId?: string;
  customerPhone?: string;
  planId: string;
  planName: string;
  trafficLabel: string;
  durationMonths: 1 | 2 | 3;
  amountToman: number;
  discountToman: number;
  wholesaleToman?: number;
  orderType: OrderType;
  isGift?: boolean;
  giftCode?: string;
  referralCodeUsed?: string;
  existingSubCode?: string;
  customerContact?: string;
  receiptDataUrl: string;
  status: OrderStatus;
  subscriptionUrl?: string;
  pasarguardUsername?: string;
  referralCode?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

interface KVLike {
  get<T = unknown>(key: string, type: "json"): Promise<T | null>;
  get(key: string, type: "text"): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete?(key: string): Promise<void>;
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function makeSampleReceiptSvg(amountText: string, refNo: string, timeText: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="720" viewBox="0 0 540 720">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#1e293b"/>
      </linearGradient>
    </defs>
    <rect width="540" height="720" fill="url(#g)" rx="24"/>
    <circle cx="270" cy="110" r="38" fill="#10B981" fill-opacity="0.18"/>
    <path d="M254 110 l11 11 l22 -24" stroke="#10B981" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="270" y="180" text-anchor="middle" fill="#10B981" font-family="Tahoma, sans-serif" font-size="22" font-weight="bold">انتقال وجه موفق</text>
    <text x="270" y="232" text-anchor="middle" fill="#F8FAFC" font-family="Tahoma, sans-serif" font-size="36" font-weight="bold">${amountText}</text>
    <rect x="44" y="275" width="452" height="2" fill="#334155"/>
    <text x="460" y="330" text-anchor="end" fill="#94A3B8" font-family="Tahoma, sans-serif" font-size="18">بانک مقصد</text>
    <text x="80" y="330" text-anchor="start" fill="#F8FAFC" font-family="Tahoma, sans-serif" font-size="18">بلوبانک سامان</text>
    <text x="460" y="385" text-anchor="end" fill="#94A3B8" font-family="Tahoma, sans-serif" font-size="18">به نام</text>
    <text x="80" y="385" text-anchor="start" fill="#F8FAFC" font-family="Tahoma, sans-serif" font-size="18">قاسم‌پور</text>
    <text x="460" y="440" text-anchor="end" fill="#94A3B8" font-family="Tahoma, sans-serif" font-size="18">شماره کارت مقصد</text>
    <text x="80" y="440" text-anchor="start" fill="#F8FAFC" font-family="Tahoma, sans-serif" font-size="18">6219-8619-****-7211</text>
    <text x="460" y="495" text-anchor="end" fill="#94A3B8" font-family="Tahoma, sans-serif" font-size="18">کد پیگیری</text>
    <text x="80" y="495" text-anchor="start" fill="#10B981" font-family="Tahoma, sans-serif" font-size="18">${refNo}</text>
    <text x="460" y="550" text-anchor="end" fill="#94A3B8" font-family="Tahoma, sans-serif" font-size="18">زمان تراکنش</text>
    <text x="80" y="550" text-anchor="start" fill="#F8FAFC" font-family="Tahoma, sans-serif" font-size="18">${timeText}</text>
    <rect x="44" y="600" width="452" height="64" rx="14" fill="#10B981" fill-opacity="0.1"/>
    <text x="270" y="638" text-anchor="middle" fill="#94A3B8" font-family="Tahoma, sans-serif" font-size="16">رسید دیجیتال شبکه شتاب • تایید شده</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const SEED_ORDERS: VpnOrder[] = [
  {
    id: "ord_seed_1",
    orderCode: "PN-4821",
    resellerId: null,
    customerPhone: "09123456789",
    planId: "do-unlimited",
    planName: "دوکاربره نامحدود",
    trafficLabel: "حجم نامحدود",
    durationMonths: 3,
    amountToman: 1247000,
    discountToman: 100000,
    orderType: "new",
    customerContact: "09123456789",
    receiptDataUrl: makeSampleReceiptSvg("۱,۲۴۷,۰۰۰ تومان", "۹۴۸۲۷۱۰۵", "۱۶:۵۸ - امروز"),
    status: "pending",
    createdAt: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
  },
  {
    id: "ord_seed_2",
    orderCode: "AT-4812",
    resellerId: null,
    customerPhone: "09121112233",
    planId: "tak-unlimited",
    planName: "تک‌کاربره نامحدود",
    trafficLabel: "حجم نامحدود",
    durationMonths: 1,
    amountToman: 399000,
    discountToman: 0,
    orderType: "new",
    receiptDataUrl: makeSampleReceiptSvg("۳۹۹,۰۰۰ تومان", "۷۱۲۹۰۴۳۱", "۱۵:۲۰ - امروز"),
    status: "approved",
    subscriptionUrl: "https://sub.anotherthing.vip/v1/sub/at_9a7f3c8e21b4",
    pasarguardUsername: "at_4812_demo",
    referralCode: "AT-7K9M",
    createdAt: new Date(Date.now() - 1000 * 60 * 48).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 47).toISOString(),
  },
];

const KV_KEY = "orders_list";
const KV_RECEIPT_PREFIX = "receipt:";
const KV_TG_MSGS_PREFIX = "tg_msgs:";
let memoryOrders: VpnOrder[] | null = null;
const memoryReceipts = new Map<string, string>();
const memoryTgMsgs = new Map<string, TelegramMessageRef[]>();

export interface TelegramMessageRef {
  chatId: string;
  messageId: number;
  isCaption: boolean;
}

async function getCloudflareKV(): Promise<KVLike | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx.env as unknown as { ORDERS_KV?: KVLike } | undefined;
    return env?.ORDERS_KV ?? null;
  } catch {
    return null;
  }
}

async function readOrders(): Promise<VpnOrder[]> {
  const kv = await getCloudflareKV();
  if (kv) {
    const stored = await kv.get<VpnOrder[]>(KV_KEY, "json");
    if (Array.isArray(stored)) return stored;
    await kv.put(KV_KEY, JSON.stringify(SEED_ORDERS));
    return [...SEED_ORDERS];
  }

  if (memoryOrders) return memoryOrders;
  if (typeof process !== "undefined" && process.versions?.node) {
    try {
      const fsMod = "node:fs/promises";
      const pathMod = "node:path";
      const fs = await import(/* @vite-ignore */ fsMod);
      const path = await import(/* @vite-ignore */ pathMod);
      const dataFile = path.join(process.cwd(), ".data", "orders.json");
      const raw = await fs.readFile(dataFile, "utf8");
      const parsed = JSON.parse(raw) as VpnOrder[];
      memoryOrders = Array.isArray(parsed) ? parsed : [...SEED_ORDERS];
      return memoryOrders;
    } catch {
      // fall through
    }
  }
  memoryOrders = [...SEED_ORDERS];
  await writeOrders(memoryOrders);
  return memoryOrders;
}

async function writeOrders(orders: VpnOrder[]): Promise<void> {
  const kv = await getCloudflareKV();
  if (kv) {
    // Keep orders_list lightweight: offload up to 5 inline base64 receipts per write
    // so orders_list never hits Cloudflare KV's 25MB value limit or slows 1s polling.
    let offloaded = 0;
    const compactOrders: VpnOrder[] = [];
    for (const o of orders) {
      if (
        offloaded < 5 &&
        o.receiptDataUrl &&
        o.receiptDataUrl.startsWith("data:image/") &&
        o.receiptDataUrl.length > 2000
      ) {
        await kv.put(`${KV_RECEIPT_PREFIX}${o.id}`, o.receiptDataUrl);
        compactOrders.push({
          ...o,
          receiptDataUrl: `/api/orders/${o.id}/receipt`,
        });
        offloaded++;
      } else {
        compactOrders.push(o);
      }
    }
    await kv.put(KV_KEY, JSON.stringify(compactOrders));
    return;
  }

  memoryOrders = orders;
  if (typeof process !== "undefined" && process.versions?.node) {
    try {
      const fsMod = "node:fs/promises";
      const pathMod = "node:path";
      const fs = await import(/* @vite-ignore */ fsMod);
      const path = await import(/* @vite-ignore */ pathMod);
      const dataDir = path.join(process.cwd(), ".data");
      const dataFile = path.join(dataDir, "orders.json");
      await fs.mkdir(dataDir, { recursive: true });
      await fs.writeFile(dataFile, JSON.stringify(orders, null, 2), "utf8");
    } catch {
      // ignore
    }
  }
}

export async function getOrderReceipt(id: string): Promise<string | null> {
  const kv = await getCloudflareKV();
  if (kv) {
    const separated = await kv.get(`${KV_RECEIPT_PREFIX}${id}`, "text");
    if (separated && separated.startsWith("data:")) {
      return separated;
    }
  } else {
    const mem = memoryReceipts.get(id);
    if (mem) return mem;
  }
  const order = await getOrderById(id);
  if (order?.receiptDataUrl && order.receiptDataUrl.startsWith("data:")) {
    return order.receiptDataUrl;
  }
  return null;
}

export async function listOrders(resellerId?: string | null): Promise<VpnOrder[]> {
  const orders = await readOrders();
  const filtered =
    resellerId === undefined
      ? orders
      : orders.filter((o) => (o.resellerId ?? null) === resellerId);
  return [...filtered].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getOrderById(id: string): Promise<VpnOrder | undefined> {
  const orders = await readOrders();
  return orders.find((o) => o.id === id || o.orderCode === id);
}

export async function getOrderByGiftCode(giftCode: string): Promise<VpnOrder | undefined> {
  const orders = await readOrders();
  return orders.find((o) => o.giftCode === giftCode);
}

export interface CreateOrderInput {
  resellerId?: string | null;
  customerId?: string;
  customerPhone?: string;
  planId: string;
  planName: string;
  trafficLabel: string;
  durationMonths: 1 | 2 | 3;
  amountToman: number;
  discountToman: number;
  wholesaleToman?: number;
  orderType: OrderType;
  isGift?: boolean;
  referralCodeUsed?: string;
  existingSubCode?: string;
  customerContact?: string;
  receiptDataUrl: string;
}

export async function createOrder(input: CreateOrderInput): Promise<VpnOrder> {
  const orders = await readOrders();
  const now = new Date().toISOString();
  const id = `ord_${randomHex(6)}`;
  const numCode = 4830 + orders.length;
  const giftCode = input.isGift ? `GIFT-${randomHex(3).toUpperCase()}` : undefined;
  const kv = await getCloudflareKV();
  let storedReceiptField = input.receiptDataUrl;
  if (kv) {
    await kv.put(`${KV_RECEIPT_PREFIX}${id}`, input.receiptDataUrl);
    storedReceiptField = `/api/orders/${id}/receipt`;
  } else {
    memoryReceipts.set(id, input.receiptDataUrl);
  }

  const order: VpnOrder = {
    id,
    orderCode: `PN-${numCode}`,
    resellerId: input.resellerId ?? null,
    customerId: input.customerId,
    customerPhone: input.customerPhone,
    planId: input.planId,
    planName: input.planName,
    trafficLabel: input.trafficLabel,
    durationMonths: input.durationMonths,
    amountToman: input.amountToman,
    discountToman: input.discountToman,
    wholesaleToman: input.wholesaleToman ?? 0,
    orderType: input.orderType,
    isGift: Boolean(input.isGift),
    giftCode,
    referralCodeUsed: input.referralCodeUsed?.trim() || undefined,
    existingSubCode: input.existingSubCode?.trim() || undefined,
    customerContact: input.customerContact?.trim() || input.customerPhone || undefined,
    receiptDataUrl: storedReceiptField,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };
  const updated = [order, ...orders];
  await writeOrders(updated);
  // Return full receiptDataUrl so Telegram sendPhoto receives the real image immediately
  return { ...order, receiptDataUrl: input.receiptDataUrl };
}

export async function updateOrderStatus(
  id: string,
  action: "approve" | "reject",
  rejectionReason?: string,
  overrideSubscriptionUrl?: string,
  pasarguardUsername?: string
): Promise<VpnOrder | null> {
  const orders = await readOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx === -1) return null;

  const existing = orders[idx];
  const now = new Date().toISOString();

  let updatedOrder: VpnOrder;
  if (action === "approve") {
    const token = randomHex(8);
    const refSuffix = randomHex(2).toUpperCase();
    updatedOrder = {
      ...existing,
      status: "approved",
      subscriptionUrl:
        overrideSubscriptionUrl ??
        existing.subscriptionUrl ??
        `https://sub.anotherthing.vip/v1/sub/at_${token}`,
      pasarguardUsername:
        pasarguardUsername ?? existing.pasarguardUsername ?? existing.orderCode,
      referralCode: existing.referralCode ?? `AT-${refSuffix}`,
      rejectionReason: undefined,
      updatedAt: now,
    };
  } else {
    updatedOrder = {
      ...existing,
      status: "rejected",
      rejectionReason:
        rejectionReason?.trim() || "تصویر فیش ناخوانا است یا مبلغ مطابقت ندارد.",
      updatedAt: now,
    };
  }

  const nextOrders = [...orders];
  nextOrders[idx] = updatedOrder;
  await writeOrders(nextOrders);
  return updatedOrder;
}

export async function clearOrderHistory(
  resellerId: string | null = null
): Promise<number> {
  const orders = await readOrders();
  const removed = orders.filter((o) =>
    resellerId === null
      ? o.resellerId === null || o.resellerId === undefined
      : o.resellerId === resellerId
  );
  const kept = orders.filter((o) =>
    resellerId === null
      ? o.resellerId !== null && o.resellerId !== undefined
      : o.resellerId !== resellerId
  );
  const kv = await getCloudflareKV();
  if (kv && typeof kv.delete === "function") {
    for (const r of removed.slice(0, 20)) {
      await kv.delete(`${KV_RECEIPT_PREFIX}${r.id}`).catch(() => {});
    }
  } else {
    for (const r of removed) memoryReceipts.delete(r.id);
  }
  const removedCount = orders.length - kept.length;
  await writeOrders(kept);
  return removedCount;
}

export async function saveOrderTelegramMessages(
  orderId: string,
  refs: TelegramMessageRef[]
): Promise<void> {
  if (!orderId || refs.length === 0) return;
  const kv = await getCloudflareKV();
  if (kv) {
    await kv.put(`${KV_TG_MSGS_PREFIX}${orderId}`, JSON.stringify(refs));
    return;
  }
  memoryTgMsgs.set(orderId, refs);
}

export async function getOrderTelegramMessages(
  orderId: string
): Promise<TelegramMessageRef[]> {
  if (!orderId) return [];
  const kv = await getCloudflareKV();
  if (kv) {
    const stored = await kv.get<TelegramMessageRef[]>(
      `${KV_TG_MSGS_PREFIX}${orderId}`,
      "json"
    );
    return Array.isArray(stored) ? stored : [];
  }
  return memoryTgMsgs.get(orderId) ?? [];
}
