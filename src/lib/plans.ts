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
  { months: 2, label: "۲ ماهه", discountTotal: 50000, badge: "به‌صرفه" },
  { months: 3, label: "۳ ماهه", discountTotal: 100000, badge: "پیشنهاد ویژه" },
];

export const VPN_PLANS: VpnPlan[] = [
  {
    id: "tak-unlimited",
    name: "تک‌کاربره نامحدود",
    trafficLabel: "حجم نامحدود",
    subtitle: "مناسب استفاده شخصی با سرعت ثابت",
    devices: 1,
    monthlyPrice: 399000,
    features: ["۱ کاربر همزمان", "حجم نامحدود", "تحویل آنی"],
  },
  {
    id: "do-unlimited",
    name: "دوکاربره نامحدود",
    trafficLabel: "حجم نامحدود",
    subtitle: "پرفروش‌ترین • مناسب گوشی و لپ‌تاپ",
    devices: 2,
    monthlyPrice: 449000,
    popular: true,
    features: ["۲ کاربر همزمان", "حجم نامحدود", "آی‌پی ثابت"],
  },
  {
    id: "se-unlimited",
    name: "سه‌کاربره نامحدود",
    trafficLabel: "حجم نامحدود",
    subtitle: "مناسب خانواده، گیم و ترید",
    devices: 3,
    monthlyPrice: 549000,
    features: ["۳ کاربر همزمان", "حجم نامحدود", "پینگ پایین"],
  },
];

export const DEFAULT_WHOLESALE_PRICES: Record<string, number> = {
  "tak-unlimited": 250000,
  "do-unlimited": 290000,
  "se-unlimited": 360000,
};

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
  durations: DurationOption[] = DURATION_OPTIONS
) {
  const baseTotal = plan.monthlyPrice * months;
  const durationOpt = durations.find((d) => d.months === months) ?? durations[0];
  const discount = getDurationDiscount(durationOpt, months);
  const finalPrice = Math.max(0, baseTotal - discount);
  return {
    baseTotal,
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
