export type DurationMonths = 1 | 2 | 3;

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
  discountPerMonth: number;
  badge?: string;
}

export const DURATION_OPTIONS: DurationOption[] = [
  { months: 1, label: "۱ ماهه", discountPerMonth: 0 },
  { months: 2, label: "۲ ماهه", discountPerMonth: 25000, badge: "به‌صرفه" },
  { months: 3, label: "۳ ماهه", discountPerMonth: 45000, badge: "پیشنهاد ویژه" },
];

export const VPN_PLANS: VpnPlan[] = [
  {
    id: "plus-50",
    name: "پلاس",
    trafficLabel: "۵۰ گیگابایت",
    subtitle: "مناسب وب‌گردی، تلگرام و اینستاگرام",
    devices: 2,
    monthlyPrice: 199000,
    features: ["۲ کاربر همزمان", "پروتکل VLESS Reality", "تحویل آنی"],
  },
  {
    id: "pro-100",
    name: "پرو",
    trafficLabel: "۱۰۰ گیگابایت",
    subtitle: "پرطرفدار • سرعت بالا و آی‌پی ثابت",
    devices: 3,
    monthlyPrice: 299000,
    popular: true,
    features: ["۳ کاربر همزمان", "آی‌پی ثابت اختصاصی", "پشتیبانی ۲۴/۷"],
  },
  {
    id: "vip-unlimited",
    name: "نامحدود VIP",
    trafficLabel: "حجم نامحدود",
    subtitle: "مناسب ترید، گیمینگ و دانلود سنگین",
    devices: 5,
    monthlyPrice: 399000,
    features: ["۵ کاربر همزمان", "سرور مستقیم آلمان و هلند", "پینگ پایین"],
  },
];

export function calculatePlanPricing(plan: VpnPlan, months: DurationMonths) {
  const baseTotal = plan.monthlyPrice * months;
  const durationOpt = DURATION_OPTIONS.find((d) => d.months === months) ?? DURATION_OPTIONS[0];
  const discount = durationOpt.discountPerMonth * months;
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
