import {
  VPN_PLANS,
  DEFAULT_WHOLESALE_PRICES,
  type AccentTheme,
} from "./plans";
import { DEFAULT_THEME_CONFIG, type ResellerThemeConfig } from "./themes";
import type { ManagedPlan } from "./settings-store";
import { hashSecret } from "./auth";

export interface CustomerRecord {
  id: string;
  resellerId: string | null;
  phone: string;
  pinHash: string;
  referralCode: string;
  referredByCode?: string;
  bonusDaysEarned: number;
  invitedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResellerRecord {
  id: string;
  slug: string;
  username: string;
  passwordHash: string;
  brandName: string;
  logoDataUrl?: string;
  accentTheme: AccentTheme;
  themeConfig?: ResellerThemeConfig;
  cardNumber: string;
  cardHolder: string;
  whatsappUrl: string;
  telegramSupportUrl?: string;
  baleSupportUrl?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  approvalEtaText?: string;
  walletBalance: number;
  wholesalePrices: Record<string, number>;
  retailPlans: ManagedPlan[];
  trialEnabled: boolean;
  isActive: boolean;
  createdAt: string;
}

export type PublicResellerStorefront = Omit<
  ResellerRecord,
  "passwordHash" | "walletBalance" | "wholesalePrices" | "username" | "telegramBotToken" | "telegramChatId"
>;

export interface WalletTransaction {
  id: string;
  resellerId: string;
  type: "topup" | "order_deduction" | "refund";
  amount: number;
  balanceAfter: number;
  orderId?: string;
  note: string;
  createdAt: string;
}

export interface TrialRecord {
  id: string;
  resellerId: string | null;
  phone: string;
  ipAddress: string;
  subscriptionUrl: string;
  pasarguardUsername: string;
  expiresAt: string;
  createdAt: string;
}

interface PlatformData {
  customers: CustomerRecord[];
  resellers: ResellerRecord[];
  walletTransactions: WalletTransaction[];
  trials: TrialRecord[];
  nextUserSeq?: number;
}

interface KVLike {
  get<T = unknown>(key: string, type: "json"): Promise<T | null>;
  put(key: string, value: string): Promise<void>;
}

const KV_PLATFORM_KEY = "platform_data";
let memoryPlatform: PlatformData | null = null;

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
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

async function getSeedPlatform(): Promise<PlatformData> {
  const demoPassHash = await hashSecret("ali1234");
  const defaultRetail: ManagedPlan[] = VPN_PLANS.map((p) => ({
    ...p,
    enabled: true,
    dataLimitGB: 0,
  }));
  return {
    customers: [],
    resellers: [
      {
        id: "res_demo_ali",
        slug: "ali",
        username: "ali",
        passwordHash: demoPassHash,
        brandName: "آریا نت",
        logoDataUrl: "",
        accentTheme: "emerald",
        themeConfig: { ...DEFAULT_THEME_CONFIG, accentTheme: "emerald" },
        cardNumber: "6219861000001111",
        cardHolder: "علی رضایی",
        whatsappUrl: "",
        telegramSupportUrl: "",
        baleSupportUrl: "",
        telegramBotToken: "",
        telegramChatId: "",
        approvalEtaText: "زیر ۲ دقیقه",
        walletBalance: 1500000,
        wholesalePrices: { ...DEFAULT_WHOLESALE_PRICES },
        retailPlans: defaultRetail,
        trialEnabled: true,
        isActive: true,
        createdAt: new Date().toISOString(),
      },
    ],
    walletTransactions: [
      {
        id: "wtx_seed_1",
        resellerId: "res_demo_ali",
        type: "topup",
        amount: 1500000,
        balanceAfter: 1500000,
        note: "شارژ اولیه کیف پول نماینده",
        createdAt: new Date().toISOString(),
      },
    ],
    trials: [],
  };
}

async function readPlatform(): Promise<PlatformData> {
  const kv = await getCloudflareKV();
  if (kv) {
    const stored = await kv.get<PlatformData>(KV_PLATFORM_KEY, "json");
    if (stored && Array.isArray(stored.resellers)) return stored;
    const seed = await getSeedPlatform();
    await kv.put(KV_PLATFORM_KEY, JSON.stringify(seed));
    return seed;
  }

  if (memoryPlatform) return memoryPlatform;
  if (typeof process !== "undefined" && process.versions?.node) {
    try {
      const fsMod = "node:fs/promises";
      const pathMod = "node:path";
      const fs = await import(/* @vite-ignore */ fsMod);
      const path = await import(/* @vite-ignore */ pathMod);
      const file = path.join(process.cwd(), ".data", "platform.json");
      const raw = await fs.readFile(file, "utf8");
      const parsed = JSON.parse(raw) as PlatformData;
      if (parsed && Array.isArray(parsed.resellers)) {
        memoryPlatform = parsed;
        return memoryPlatform;
      }
    } catch {
      // fall through
    }
  }
  const seed = await getSeedPlatform();
  memoryPlatform = seed;
  await writePlatform(seed);
  return seed;
}

async function writePlatform(data: PlatformData): Promise<void> {
  const kv = await getCloudflareKV();
  if (kv) {
    await kv.put(KV_PLATFORM_KEY, JSON.stringify(data));
    return;
  }

  memoryPlatform = data;
  if (typeof process !== "undefined" && process.versions?.node) {
    try {
      const fsMod = "node:fs/promises";
      const pathMod = "node:path";
      const fs = await import(/* @vite-ignore */ fsMod);
      const path = await import(/* @vite-ignore */ pathMod);
      const dir = path.join(process.cwd(), ".data");
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(
        path.join(dir, "platform.json"),
        JSON.stringify(data, null, 2),
        "utf8"
      );
    } catch {
      // ignore
    }
  }
}

// ---------- CUSTOMERS ----------
export async function upsertCustomerOnOrder(params: {
  phone: string;
  pin?: string;
  resellerId: string | null;
  referredByCode?: string;
}): Promise<CustomerRecord> {
  const db = await readPlatform();
  const now = new Date().toISOString();
  const existingIdx = db.customers.findIndex(
    (c) => c.phone === params.phone && c.resellerId === params.resellerId
  );

  if (existingIdx !== -1) {
    const existing = db.customers[existingIdx];
    const nextPinHash =
      params.pin && /^\d{4}$/.test(params.pin)
        ? await hashSecret(params.pin)
        : existing.pinHash;
    const updated: CustomerRecord = {
      ...existing,
      pinHash: nextPinHash,
      updatedAt: now,
    };
    db.customers[existingIdx] = updated;
    await writePlatform(db);
    return updated;
  }

  const last4Digits = params.phone.replace(/\D/g, "").slice(-4);
  const defaultPin =
    params.pin && /^\d{4}$/.test(params.pin)
      ? params.pin
      : last4Digits.length === 4
      ? last4Digits
      : "1234";
  const record: CustomerRecord = {
    id: `cust_${randomHex(5)}`,
    resellerId: params.resellerId,
    phone: params.phone,
    pinHash: await hashSecret(defaultPin),
    referralCode: `AT${randomHex(2).toUpperCase()}`,
    referredByCode: params.referredByCode?.trim() || undefined,
    bonusDaysEarned: 0,
    invitedCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  db.customers.unshift(record);
  await writePlatform(db);
  return record;
}

export async function authenticateCustomer(
  phone: string,
  pin: string,
  resellerId: string | null
): Promise<CustomerRecord | null> {
  const db = await readPlatform();
  const customer = db.customers.find(
    (c) => c.phone === phone && c.resellerId === resellerId
  );
  if (!customer) return null;
  const h = await hashSecret(pin);
  return h === customer.pinHash ? customer : null;
}

export async function getCustomerById(id: string): Promise<CustomerRecord | undefined> {
  const db = await readPlatform();
  return db.customers.find((c) => c.id === id);
}

export async function listCustomersByReseller(
  resellerId: string | null
): Promise<CustomerRecord[]> {
  const db = await readPlatform();
  return db.customers.filter((c) => c.resellerId === resellerId);
}

export interface ReferralRewardResult {
  credited: boolean;
  bonusDays: number;
  inviterPhone?: string;
  inviterUsername?: string;
  panelExtended: boolean;
  newExpiresAt?: string;
  error?: string;
}

export async function getNextUserSequence(): Promise<number> {
  const db = await readPlatform();
  const current = Math.max(696, Math.floor(db.nextUserSeq ?? 696));
  db.nextUserSeq = current + 1;
  await writePlatform(db);
  return current;
}

export async function getCustomerByReferralCode(
  code: string | undefined
): Promise<CustomerRecord | undefined> {
  if (!code?.trim()) return undefined;
  const db = await readPlatform();
  const target = code.trim().toLowerCase();
  return db.customers.find((c) => c.referralCode.toLowerCase() === target);
}

export async function creditReferralReward(
  referralCodeUsed: string | undefined,
  bonusDays = 15
): Promise<ReferralRewardResult> {
  if (!referralCodeUsed?.trim()) {
    return { credited: false, bonusDays, panelExtended: false };
  }
  const db = await readPlatform();
  const target = referralCodeUsed.trim().toLowerCase();
  const idx = db.customers.findIndex(
    (c) => c.referralCode.toLowerCase() === target
  );
  if (idx === -1) {
    return {
      credited: false,
      bonusDays,
      panelExtended: false,
      error: "کد معرف یافت نشد",
    };
  }

  const inviter = {
    ...db.customers[idx],
    invitedCount: db.customers[idx].invitedCount + 1,
    bonusDaysEarned: db.customers[idx].bonusDaysEarned + bonusDays,
    updatedAt: new Date().toISOString(),
  };
  db.customers[idx] = inviter;
  await writePlatform(db);

  // Locate inviter's latest approved subscription and extend it in PasarGuard
  try {
    const { listOrders } = await import("./orders-store");
    const orders = await listOrders();
    const inviterOrder = orders.find(
      (o) =>
        o.status === "approved" &&
        (o.customerId === inviter.id ||
          (Boolean(inviter.phone) && o.customerPhone === inviter.phone)) &&
        Boolean(o.pasarguardUsername || o.existingSubCode)
    );
    const inviterUsername =
      inviterOrder?.pasarguardUsername || inviterOrder?.existingSubCode;

    if (!inviterUsername) {
      return {
        credited: true,
        bonusDays,
        inviterPhone: inviter.phone,
        panelExtended: false,
        error: "اشتراک فعالی برای معرف پیدا نشد",
      };
    }

    const { extendPasarguardUserDays } = await import("./pasarguard");
    const ext = await extendPasarguardUserDays(inviterUsername, bonusDays);
    return {
      credited: true,
      bonusDays,
      inviterPhone: inviter.phone,
      inviterUsername,
      panelExtended: ext.synced,
      newExpiresAt: ext.expiresAt,
      error: ext.error,
    };
  } catch (err) {
    return {
      credited: true,
      bonusDays,
      inviterPhone: inviter.phone,
      panelExtended: false,
      error: err instanceof Error ? err.message : "خطا در تمدید اشتراک معرف",
    };
  }
}

// ---------- TRIALS ----------
export async function findExistingTrial(
  phone: string,
  ipAddress: string,
  resellerId: string | null
): Promise<TrialRecord | undefined> {
  const db = await readPlatform();
  return db.trials.find(
    (t) =>
      t.resellerId === resellerId &&
      ((phone && t.phone === phone) ||
        (ipAddress !== "unknown" && t.ipAddress === ipAddress))
  );
}

export async function recordTrial(trial: Omit<TrialRecord, "id" | "createdAt">): Promise<TrialRecord> {
  const db = await readPlatform();
  const rec: TrialRecord = {
    ...trial,
    id: `trl_${randomHex(5)}`,
    createdAt: new Date().toISOString(),
  };
  db.trials.unshift(rec);
  await writePlatform(db);
  return rec;
}

// ---------- RESELLERS ----------
export async function listResellers(): Promise<ResellerRecord[]> {
  const db = await readPlatform();
  return db.resellers;
}

export async function getResellerBySlug(slug: string): Promise<ResellerRecord | undefined> {
  const db = await readPlatform();
  return db.resellers.find((r) => r.slug.toLowerCase() === slug.toLowerCase());
}

export async function getResellerById(id: string): Promise<ResellerRecord | undefined> {
  const db = await readPlatform();
  return db.resellers.find((r) => r.id === id);
}

export async function authenticateReseller(
  username: string,
  password: string
): Promise<ResellerRecord | null> {
  const db = await readPlatform();
  const r = db.resellers.find(
    (x) => x.username.toLowerCase() === username.trim().toLowerCase() && x.isActive
  );
  if (!r) return null;
  const h = await hashSecret(password);
  return h === r.passwordHash ? r : null;
}

export async function createReseller(input: {
  slug: string;
  username: string;
  password: string;
  brandName: string;
  accentTheme?: AccentTheme;
  cardNumber?: string;
  cardHolder?: string;
  whatsappUrl?: string;
  initialWallet?: number;
  wholesalePrices?: Record<string, number>;
}): Promise<ResellerRecord> {
  const db = await readPlatform();
  const cleanSlug = input.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (db.resellers.some((r) => r.slug === cleanSlug || r.username === input.username.trim())) {
    throw new Error("نام کاربری یا آدرس فروشگاه (slug) تکراری است");
  }
  const wholesale = input.wholesalePrices ?? { ...DEFAULT_WHOLESALE_PRICES };
  const retailPlans: ManagedPlan[] = VPN_PLANS.map((p) => ({
    ...p,
    enabled: true,
    dataLimitGB: 0,
  }));
  const balance = Math.max(0, Number(input.initialWallet || 0));
  const rec: ResellerRecord = {
    id: `res_${randomHex(5)}`,
    slug: cleanSlug,
    username: input.username.trim(),
    passwordHash: await hashSecret(input.password),
    brandName: input.brandName.trim() || cleanSlug,
    accentTheme: input.accentTheme ?? "mono",
    themeConfig: {
      ...DEFAULT_THEME_CONFIG,
      accentTheme: input.accentTheme ?? "mono",
    },
    cardNumber: input.cardNumber?.replace(/\D/g, "") || "6219861913547211",
    cardHolder: input.cardHolder?.trim() || input.brandName.trim(),
    whatsappUrl: input.whatsappUrl?.trim() || "",
    walletBalance: balance,
    wholesalePrices: wholesale,
    retailPlans,
    trialEnabled: true,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  db.resellers.unshift(rec);
  if (balance > 0) {
    db.walletTransactions.unshift({
      id: `wtx_${randomHex(5)}`,
      resellerId: rec.id,
      type: "topup",
      amount: balance,
      balanceAfter: balance,
      note: "شارژ اولیه توسط مدیریت",
      createdAt: new Date().toISOString(),
    });
  }
  await writePlatform(db);
  return rec;
}

export async function updateReseller(
  id: string,
  patch: Partial<Omit<ResellerRecord, "id" | "passwordHash" | "createdAt">> & {
    newPassword?: string;
  }
): Promise<ResellerRecord | null> {
  const db = await readPlatform();
  const idx = db.resellers.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const current = db.resellers[idx];
  const passwordHash =
    patch.newPassword && patch.newPassword.trim().length >= 4
      ? await hashSecret(patch.newPassword.trim())
      : current.passwordHash;
  const { newPassword: _np, ...rest } = patch;
  const updated: ResellerRecord = {
    ...current,
    ...rest,
    passwordHash,
  };
  db.resellers[idx] = updated;
  await writePlatform(db);
  return updated;
}

export async function topUpResellerWallet(
  resellerId: string,
  amount: number,
  note: string
): Promise<{ reseller: ResellerRecord; tx: WalletTransaction } | null> {
  const db = await readPlatform();
  const idx = db.resellers.findIndex((r) => r.id === resellerId);
  if (idx === -1) return null;
  const current = db.resellers[idx];
  const nextBalance = current.walletBalance + Math.round(amount);
  const updated = { ...current, walletBalance: nextBalance };
  db.resellers[idx] = updated;
  const tx: WalletTransaction = {
    id: `wtx_${randomHex(5)}`,
    resellerId,
    type: amount >= 0 ? "topup" : "refund",
    amount: Math.round(amount),
    balanceAfter: nextBalance,
    note: note.trim() || "شارژ کیف پول",
    createdAt: new Date().toISOString(),
  };
  db.walletTransactions.unshift(tx);
  await writePlatform(db);
  return { reseller: updated, tx };
}

export async function deductResellerWalletForOrder(
  resellerId: string,
  wholesaleAmount: number,
  orderId: string,
  orderCode: string
): Promise<{ ok: boolean; error?: string; balanceAfter?: number }> {
  const db = await readPlatform();
  const idx = db.resellers.findIndex((r) => r.id === resellerId);
  if (idx === -1) return { ok: false, error: "نماینده یافت نشد" };
  const current = db.resellers[idx];
  if (current.walletBalance < wholesaleAmount) {
    return { ok: false, error: "موجودی کیف پول کافی نیست" };
  }
  const nextBalance = current.walletBalance - wholesaleAmount;
  db.resellers[idx] = { ...current, walletBalance: nextBalance };
  db.walletTransactions.unshift({
    id: `wtx_${randomHex(5)}`,
    resellerId,
    type: "order_deduction",
    amount: -wholesaleAmount,
    balanceAfter: nextBalance,
    orderId,
    note: `کسر عمده سفارش ${orderCode}`,
    createdAt: new Date().toISOString(),
  });
  await writePlatform(db);
  return { ok: true, balanceAfter: nextBalance };
}

export async function listWalletTransactions(
  resellerId: string
): Promise<WalletTransaction[]> {
  const db = await readPlatform();
  return db.walletTransactions.filter((t) => t.resellerId === resellerId);
}

export async function deleteReseller(id: string): Promise<boolean> {
  const db = await readPlatform();
  const next = db.resellers.filter((r) => r.id !== id);
  if (next.length === db.resellers.length) return false;
  db.resellers = next;
  await writePlatform(db);
  return true;
}

export async function clearResellerWalletHistory(
  resellerId: string
): Promise<number> {
  const db = await readPlatform();
  const nextTx = db.walletTransactions.filter((t) => t.resellerId !== resellerId);
  const removed = db.walletTransactions.length - nextTx.length;
  db.walletTransactions = nextTx;
  await writePlatform(db);
  return removed;
}
