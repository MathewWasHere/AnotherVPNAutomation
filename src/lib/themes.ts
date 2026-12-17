import { ACCENT_THEMES, type AccentTheme } from "./plans";

export type SurfaceMode = "obsidian" | "midnight" | "slate" | "pearl";
export type GlassStyle = "crystal" | "frosted";
export type CornerStyle = "squircle" | "soft";
export type LayoutTemplate = "classic" | "centered-hero" | "compact";

export interface ResellerThemeConfig {
  surfaceMode: SurfaceMode;
  accentTheme: AccentTheme;
  customAccentHex?: string;
  glassStyle: GlassStyle;
  cornerStyle: CornerStyle;
  layoutTemplate?: LayoutTemplate;
  planEffectsEnabled?: boolean;
}

export const DEFAULT_THEME_CONFIG: ResellerThemeConfig = {
  surfaceMode: "obsidian",
  accentTheme: "mono",
  customAccentHex: "",
  glassStyle: "crystal",
  cornerStyle: "squircle",
  layoutTemplate: "classic",
  planEffectsEnabled: false,
};

export const SURFACE_MODES: Record<
  SurfaceMode,
  {
    label: string;
    bg: string;
    cardBg: string;
    textPrimary: string;
    textSecondary: string;
    borderColor: string;
    isLight: boolean;
  }
> = {
  obsidian: {
    label: "مشکی خالص",
    bg: "#000000",
    cardBg: "rgba(255, 255, 255, 0.05)",
    textPrimary: "#FFFFFF",
    textSecondary: "#A1A1AA",
    borderColor: "rgba(255, 255, 255, 0.14)",
    isLight: false,
  },
  midnight: {
    label: "سرمه‌ای شب",
    bg: "#040814",
    cardBg: "rgba(148, 163, 184, 0.08)",
    textPrimary: "#F8FAFC",
    textSecondary: "#94A3B8",
    borderColor: "rgba(148, 163, 184, 0.2)",
    isLight: false,
  },
  slate: {
    label: "خاکستری تیره",
    bg: "#111317",
    cardBg: "rgba(255, 255, 255, 0.07)",
    textPrimary: "#F4F4F5",
    textSecondary: "#A1A1AA",
    borderColor: "rgba(255, 255, 255, 0.16)",
    isLight: false,
  },
  pearl: {
    label: "روشن (برفی)",
    bg: "#F4F5F7",
    cardBg: "rgba(255, 255, 255, 0.78)",
    textPrimary: "#09090B",
    textSecondary: "#52525B",
    borderColor: "rgba(0, 0, 0, 0.10)",
    isLight: true,
  },
};

function getContrastText(hex: string): string {
  const clean = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#000000";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#000000" : "#FFFFFF";
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveThemePalette(
  config?: Partial<ResellerThemeConfig>,
  fallbackAccent: AccentTheme = "mono"
) {
  const surfaceKey = config?.surfaceMode ?? "obsidian";
  const surface = SURFACE_MODES[surfaceKey] ?? SURFACE_MODES.obsidian;
  const accentKey = config?.accentTheme ?? fallbackAccent;
  const preset = ACCENT_THEMES[accentKey] ?? ACCENT_THEMES.mono;
  const customHex = config?.customAccentHex?.trim();
  const hasCustom = Boolean(customHex && /^#[0-9a-fA-F]{6}$/.test(customHex));

  let primaryBg = hasCustom ? customHex! : preset.primaryBg;
  if (surface.isLight && primaryBg.toUpperCase() === "#FFFFFF") {
    primaryBg = "#09090B";
  }
  const primaryText = hasCustom
    ? getContrastText(primaryBg)
    : surface.isLight && accentKey === "mono"
    ? "#FFFFFF"
    : preset.primaryText;

  const glowRgba = hasCustom
    ? hexToRgba(primaryBg, 0.2)
    : preset.glowRgba;

  return {
    surface,
    primaryBg,
    primaryText,
    glowRgba,
    glassStyle: config?.glassStyle ?? "crystal",
    cornerStyle: config?.cornerStyle ?? "squircle",
    layoutTemplate: config?.layoutTemplate ?? "classic",
    radiusCard: (config?.cornerStyle ?? "squircle") === "squircle" ? "26px" : "18px",
    radiusPill: (config?.cornerStyle ?? "squircle") === "squircle" ? "22px" : "14px",
  };
}

export const CARD_EFFECT_OPTIONS = [
  { id: "auto", label: "خودکار", dot: "#A1A1AA" },
  { id: "emerald", label: "پرتو زمردی (Linear)", dot: "#10B981" },
  { id: "gold-glow", label: "پرتو لبه طلایی (Beam)", dot: "#F59E0B" },
  { id: "red-rain", label: "پرتو دوگانه یاقوتی", dot: "#EF4444" },
  { id: "ocean-pulse", label: "درخشش ابریشمی آبی", dot: "#38BDF8" },
  { id: "violet-aurora", label: "پرتو شفق بنفش", dot: "#A855F7" },
  { id: "none", label: "ساده", dot: "#52525B" },
] as const;

export const PLAN_BADGE_PRESETS = [
  "محبوب‌ترین",
  "اقتصادی",
  "به‌صرفه‌ترین",
  "پرفروش‌ترین",
  "پیشنهادی",
] as const;
