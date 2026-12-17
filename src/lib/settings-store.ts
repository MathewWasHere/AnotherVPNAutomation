import {
  VPN_PLANS,
  DURATION_OPTIONS,
  DESTINATION_BANK_CARD,
  type VpnPlan,
  type DurationOption,
} from "./plans";
import type { ResellerThemeConfig } from "./themes";

export type PlanCardEffect =
  | "auto"
  | "emerald"
  | "gold-glow"
  | "red-rain"
  | "ocean-pulse"
  | "violet-aurora"
  | "none";

export interface ManagedPlan extends VpnPlan {
  enabled: boolean;
  dataLimitGB: number;
  badgeText?: string;
  secondaryBadgeText?: string;
  cardEffect?: PlanCardEffect;
}

export interface AppSettings {
  brandName: string;
  tagline: string;
  planSchemaVersion?: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  adminPassword: string;
  trialEnabled?: boolean;
  globalDiscountPercent?: number;
  globalDiscountLabel?: string;
  themeConfig?: ResellerThemeConfig;
  approvalEtaText?: string;
  bankCard: {
    rawNumber: string;
    bankName: string;
    holderName: string;
  };
  durations: DurationOption[];
  plans: ManagedPlan[];
  referral: {
    enabled: boolean;
    title: string;
    description: string;
    bonusDays: number;
  };
  integrations: {
    pasarguardBaseUrl: string;
    supportTelegram: string;
  };
  updatedAt: string;
}

export type PublicAppSettings = Omit<AppSettings, "adminPassword">;

const CURRENT_PLAN_SCHEMA_VERSION = 3;

const DEFAULT_SETTINGS: AppSettings = {
  brandName: "anotherthing",
  tagline: "سریع، امن و تحویل آنی",
  planSchemaVersion: CURRENT_PLAN_SCHEMA_VERSION,
  maintenanceMode: false,
  maintenanceMessage: "در حال بروزرسانی سرورها هستیم؛ لطفاً چند دقیقه دیگر سر بزنید.",
  adminPassword: "admin1234",
  globalDiscountPercent: 30,
  globalDiscountLabel: "LAUNCH",
  bankCard: {
    rawNumber: DESTINATION_BANK_CARD.rawNumber,
    bankName: DESTINATION_BANK_CARD.bankName,
    holderName: DESTINATION_BANK_CARD.holderName,
  },
  durations: DURATION_OPTIONS,
  plans: VPN_PLANS.map((p) => ({
    ...p,
    enabled: true,
    dataLimitGB: p.id === "lite-50gb" ? 50 : 0,
    ...(p.id === "lite-50gb"
      ? { badgeText: "اقتصادی", cardEffect: "ocean-pulse" as const }
      : {}),
  })),
  referral: {
    enabled: true,
    title: "دوستت رو دعوت کن، ۱۵ روز رایگان بگیر",
    description: "با هر دوستی که از لینک تو خرید کنه، ۱۵ روز اشتراک هدیه می‌گیری.",
    bonusDays: 15,
  },
  integrations: {
    pasarguardBaseUrl: "https://p1.pxnelbot.com",
    supportTelegram: "https://t.me/mathewrepresents",
  },
  updatedAt: new Date().toISOString(),
};

interface KVLike {
  get<T = unknown>(key: string, type: "json"): Promise<T | null>;
  put(key: string, value: string): Promise<void>;
}

const KV_SETTINGS_KEY = "app_settings";
let memorySettings: AppSettings | null = null;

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

export async function getSettings(): Promise<AppSettings> {
  const kv = await getCloudflareKV();
  if (kv) {
    const stored = await kv.get<AppSettings>(KV_SETTINGS_KEY, "json");
    if (stored && Array.isArray(stored.plans)) {
      const merged = { ...DEFAULT_SETTINGS, ...stored };
      if (
        !merged.brandName ||
        /پارس|pars|another\s*vpn/i.test(merged.brandName)
      ) {
        merged.brandName = "anotherthing";
      }
      if ((stored.planSchemaVersion ?? 0) < CURRENT_PLAN_SCHEMA_VERSION) {
        if ((stored.planSchemaVersion ?? 0) < 2) {
          merged.plans = DEFAULT_SETTINGS.plans;
          merged.durations = DEFAULT_SETTINGS.durations;
        } else {
          const litePlan = DEFAULT_SETTINGS.plans.find((p) => p.id === "lite-50gb");
          if (litePlan && !merged.plans.some((p) => p.id === "lite-50gb")) {
            merged.plans = [litePlan, ...merged.plans];
          }
        }
        merged.planSchemaVersion = CURRENT_PLAN_SCHEMA_VERSION;
        await kv.put(KV_SETTINGS_KEY, JSON.stringify(merged));
      }
      if (!merged.integrations?.pasarguardBaseUrl) {
        merged.integrations = {
          ...DEFAULT_SETTINGS.integrations,
          ...merged.integrations,
          pasarguardBaseUrl: "https://p1.pxnelbot.com",
        };
      }
      return merged;
    }
    await kv.put(KV_SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS));
    return { ...DEFAULT_SETTINGS };
  }

  if (memorySettings) return memorySettings;
  if (typeof process !== "undefined" && process.versions?.node) {
    try {
      const fsMod = "node:fs/promises";
      const pathMod = "node:path";
      const fs = await import(/* @vite-ignore */ fsMod);
      const path = await import(/* @vite-ignore */ pathMod);
      const file = path.join(process.cwd(), ".data", "settings.json");
      const raw = await fs.readFile(file, "utf8");
      const parsed = JSON.parse(raw) as AppSettings;
      memorySettings = { ...DEFAULT_SETTINGS, ...parsed };
      return memorySettings;
    } catch {
      // fall through
    }
  }
  memorySettings = { ...DEFAULT_SETTINGS };
  return memorySettings;
}

export async function getPublicSettings(): Promise<PublicAppSettings> {
  const s = await getSettings();
  const { adminPassword: _pw, ...pub } = s;
  return pub;
}

export async function saveSettings(
  patch: Partial<AppSettings>
): Promise<AppSettings> {
  const current = await getSettings();
  const next: AppSettings = {
    ...current,
    ...patch,
    bankCard: patch.bankCard
      ? { ...current.bankCard, ...patch.bankCard }
      : current.bankCard,
    referral: patch.referral
      ? { ...current.referral, ...patch.referral }
      : current.referral,
    integrations: patch.integrations
      ? { ...current.integrations, ...patch.integrations }
      : current.integrations,
    themeConfig: patch.themeConfig
      ? { ...(current.themeConfig ?? {
          surfaceMode: "obsidian",
          accentTheme: "mono",
          customAccentHex: "",
          glassStyle: "crystal",
          cornerStyle: "squircle",
          planEffectsEnabled: false,
        }), ...patch.themeConfig }
      : current.themeConfig,
    plans: Array.isArray(patch.plans) ? patch.plans : current.plans,
    durations: Array.isArray(patch.durations) ? patch.durations : current.durations,
    globalDiscountPercent:
      patch.globalDiscountPercent !== undefined
        ? Math.min(95, Math.max(0, Math.round(Number(patch.globalDiscountPercent) || 0)))
        : current.globalDiscountPercent ?? 30,
    globalDiscountLabel:
      typeof patch.globalDiscountLabel === "string"
        ? patch.globalDiscountLabel.trim()
        : current.globalDiscountLabel ?? "LAUNCH",
    adminPassword:
      patch.adminPassword && patch.adminPassword.trim().length >= 4
        ? patch.adminPassword.trim()
        : current.adminPassword,
    updatedAt: new Date().toISOString(),
  };

  const kv = await getCloudflareKV();
  if (kv) {
    await kv.put(KV_SETTINGS_KEY, JSON.stringify(next));
    return next;
  }

  memorySettings = next;
  if (typeof process !== "undefined" && process.versions?.node) {
    try {
      const fsMod = "node:fs/promises";
      const pathMod = "node:path";
      const fs = await import(/* @vite-ignore */ fsMod);
      const path = await import(/* @vite-ignore */ pathMod);
      const dir = path.join(process.cwd(), ".data");
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(
        path.join(dir, "settings.json"),
        JSON.stringify(next, null, 2),
        "utf8"
      );
    } catch {
      // ignore read-only fs
    }
  }
  return next;
}
