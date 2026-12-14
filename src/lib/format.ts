const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatToman(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  return toPersianDigits(rounded.toLocaleString("en-US"));
}

export function formatCardGroups(raw16Digits: string): string[] {
  const clean = raw16Digits.replace(/\D/g, "").slice(0, 16);
  const groups: string[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    groups.push(toPersianDigits(clean.slice(i, i + 4)));
  }
  return groups;
}

export function formatRelativeTimeFa(isoDate: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 45) return "هم‌اکنون";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${toPersianDigits(mins)} دقیقه پیش`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${toPersianDigits(hours)} ساعت پیش`;
  const days = Math.floor(hours / 24);
  return `${toPersianDigits(days)} روز پیش`;
}
