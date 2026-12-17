export type DurationMonths = 1 | 2 | 3;
export type AccentTheme = "mono" | "emerald" | "ocean" | "violet" | "amber" | "rose";

export interface VpnPlan {
  id: string;
  name: string;
  trafficLabel: string;
  subtitle: string;
  devices: number;
  monthlyPrice: number;
  popular?: boolean;
  features: string[];
}

export interface DurationOption {
  months: DurationMonths;
  label: string;
  discountPerMonth?: number;
  discountTotal?: number;
  badge?: string;
}

export const DURATION_OPTIONS: DurationOption[] = [
  { months: 1, label: "۱ ماهه", discountTotal: 0 },
  { months: 2, label: "۲ ماهه", discountTotal: 50000, badge: "۵۰ت تخفیف" },
  { months: 3, label: "۳ ماهه", discountTotal: 120000, badge: "۱۲۰ت تخفیف" },
];

export const VPN_PLANS: VpnPlan[] = [
  {
    id: "lite-50gb",
    name: "لایت",
    trafficLabel: "۵۰ گیگابایت",
    subtitle: "۱ کاربر همزمان • اقتصادی",
    devices: 1,
    monthlyPrice: 299000,
    popular: true,
    features: ["۱ کاربر همزمان", "۵۰ گیگابایت ماهانه", "تحویل آنی"],
  },
  {
    id: "plus-unlimited",
    name: "پلاس",
    trafficLabel: "بینهایت",
    subtitle: "۱ کاربر همزمان • پرسرعت",
    devices: 1,
    monthlyPrice: 399000,
    features: ["۱ کاربر همزمان", "حجم بینهایت", "تحویل آنی"],
  },
  {
    id: "pro-unlimited",
    name: "پرو",
    trafficLabel: "بینهایت",
    subtitle: "۲ کاربر همزمان • پرفروش‌ترین",
    devices: 2,
    monthlyPrice: 449000,
    popular: true,
    features: ["۲ کاربر همزمان", "حجم بینهایت", "آی‌پی ثابت"],
  },
  {
    id: "ultra-unlimited",
    name: "اولترا",
    trafficLabel: "بینهایت",
    subtitle: "۳ کاربر همزمان • گیم و ترید",
    devices: 3,
    monthlyPrice: 599000,
    features: ["۳ کاربر همزمان", "حجم بینهایت", "پینگ پایین"],
  },
];

export const DEFAULT_WHOLESALE_PRICES: Record<string, number> = {
  "lite-50gb": 150000,
  "plus-unlimited": 250000,
  "pro-unlimited": 290000,
  "ultra-unlimited": 390000,
  "tak-unlimited": 250000,
  "do-unlimited": 290000,
  "se-unlimited": 360000,
};

/**
 * Computes the unit monthly wholesale price for any plan (fixed or custom reseller plan).
 */
export function computePlanWholesale(
  plan: { id: string; dataLimitGB?: number },
  wholesaleMap: Record<string, number>
): number {
  if (typeof wholesaleMap[plan.id] === "number") {
    return wholesaleMap[plan.id];
  }
  const gb = Number(plan.dataLimitGB ?? 0);
  if (gb > 0) {
    return Math.max(80000, Math.min(250000, Math.round(gb * 2500)));
  }
  return wholesaleMap["plus-unlimited"] ?? 250000;
}

export function getDurationDiscount(
  opt: DurationOption | undefined,
  months: DurationMonths
): number {
  if (!opt) return 0;
  if (typeof opt.discountTotal === "number") return opt.discountTotal;
  return (opt.discountPerMonth ?? 0) * months;
}

export function calculatePlanPricing(
  plan: VpnPlan,
  months: DurationMonths,
  durations: DurationOption[] = DURATION_OPTIONS,
  globalDiscountPercent = 0
) {
  const baseTotal = plan.monthlyPrice * months;
  const durationOpt = durations.find((d) => d.months === months) ?? durations[0];
  const durationDiscount = getDurationDiscount(durationOpt, months);
  const afterDuration = Math.max(0, baseTotal - durationDiscount);
  const pct = Math.min(95, Math.max(0, Number(globalDiscountPercent) || 0));
  const percentDiscount = pct > 0 ? Math.round((afterDuration * pct) / 100) : 0;
  const finalPrice = Math.max(0, afterDuration - percentDiscount);
  const discount = Math.max(0, baseTotal - finalPrice);
  return {
    baseTotal,
    durationDiscount,
    percentDiscount,
    discount,
    finalPrice,
  };
}

export const DESTINATION_BANK_CARD = {
  rawNumber: "6219861913547211",
  bankName: "بلوبانک (سامان)",
  holderName: "قاسم‌پور",
  cardColorLabel: "BluBank Black",
};

export const ACCENT_THEMES: Record<
  AccentTheme,
  {
    label: string;
    primaryBg: string;
    primaryText: string;
    glowRgba: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  mono: {
    label: "سیاه و سفید کلاسیک",
    primaryBg: "#FFFFFF",
    primaryText: "#000000",
    glowRgba: "rgba(255, 255, 255, 0.12)",
    badgeBg: "rgba(255, 255, 255, 0.14)",
    badgeText: "#FFFFFF",
  },
  emerald: {
    label: "زمردی",
    primaryBg: "#10B981",
    primaryText: "#000000",
    glowRgba: "rgba(16, 185, 129, 0.16)",
    badgeBg: "rgba(16, 185, 129, 0.18)",
    badgeText: "#34D399",
  },
  ocean: {
    label: "اقیانوسی",
    primaryBg: "#38BDF8",
    primaryText: "#000000",
    glowRgba: "rgba(56, 189, 248, 0.16)",
    badgeBg: "rgba(56, 189, 248, 0.18)",
    badgeText: "#7DD3FC",
  },
  violet: {
    label: "بنفش",
    primaryBg: "#A78BFA",
    primaryText: "#000000",
    glowRgba: "rgba(167, 139, 250, 0.16)",
    badgeBg: "rgba(167, 139, 250, 0.18)",
    badgeText: "#C4B5FD",
  },
  amber: {
    label: "طلایی",
    primaryBg: "#F59E0B",
    primaryText: "#000000",
    glowRgba: "rgba(245, 158, 11, 0.16)",
    badgeBg: "rgba(245, 158, 11, 0.18)",
    badgeText: "#FCD34D",
  },
  rose: {
    label: "رز",
    primaryBg: "#FB7185",
    primaryText: "#000000",
    glowRgba: "rgba(251, 113, 133, 0.16)",
    badgeBg: "rgba(251, 113, 133, 0.18)",
    badgeText: "#FDA4AF",
  },
};
