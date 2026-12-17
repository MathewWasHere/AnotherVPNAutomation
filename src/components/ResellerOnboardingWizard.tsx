"use client";

import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  Loader2,
  Megaphone,
  Palette,
  Send,
  Sparkles,
  Store,
  Tag,
  Wallet,
  X,
} from "lucide-react";
import { ACCENT_THEMES, computePlanWholesale, type AccentTheme } from "@/lib/plans";
import { formatToman, toPersianDigits } from "@/lib/format";
import type { ManagedPlan } from "@/lib/settings-store";
import { resolveThemePalette, type ResellerThemeConfig } from "@/lib/themes";

export interface WizardResellerState {
  id: string;
  slug: string;
  brandName: string;
  accentTheme: AccentTheme;
  themeConfig?: ResellerThemeConfig;
  cardNumber: string;
  cardHolder: string;
  telegramSupportUrl?: string;
  baleSupportUrl?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  wholesalePrices: Record<string, number>;
  retailPlans: ManagedPlan[];
}

interface ResellerOnboardingWizardProps {
  open: boolean;
  reseller: WizardResellerState;
  onChange: (patch: Partial<WizardResellerState>) => void;
  onSaveStep: () => Promise<boolean>;
  onTestBot: () => Promise<void>;
  testingBot: boolean;
  onComplete: () => void;
  onDismiss: () => void;
}

const STEPS = [
  {
    id: 0,
    title: "روش کار در ۱۰ ثانیه",
    subtitle: "قبل از هر چیز، ببینید سیستم فروش شما چطور کار می‌کنه:",
    icon: Store,
  },
  {
    id: 1,
    title: "اسم و رنگ فروشگاهت",
    subtitle: "مشتری‌ها فروشگاه اختصاصی شما رو با این ظاهر می‌بینن",
    icon: Palette,
  },
  {
    id: 2,
    title: "سودت رو انتخاب کن",
    subtitle: "با ۱ لمس سود هر اشتراک رو تنظیم کن یا دستی تغییر بده",
    icon: Tag,
  },
  {
    id: 3,
    title: "کارت بانکی شما",
    subtitle: "مشتری‌ها پول اشتراک رو مستقیم به این کارت واریز می‌کنن",
    icon: CreditCard,
  },
  {
    id: 4,
    title: "فروشگاهت آماده است!",
    subtitle: "لینک و متن تبلیغ آماده رو کپی کن و همین الان بفروش",
    icon: Sparkles,
  },
] as const;

const PROFIT_PRESETS = [
  { label: "+۱۰۰ هزار سود", margin: 100000 },
  { label: "+۱۵۰ هزار سود", margin: 150000 },
  { label: "+۲۰۰ هزار سود", margin: 200000 },
] as const;

export function ResellerOnboardingWizard({
  open,
  reseller,
  onChange,
  onSaveStep,
  onTestBot,
  testingBot,
  onComplete,
  onDismiss,
}: ResellerOnboardingWizardProps) {
  const [step, setStep] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [showBotOptional, setShowBotOptional] = useState(false);
  const [promoCopied, setPromoCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  if (!open) return null;

  const current = STEPS[step];
  const Icon = current.icon;
  const isFirst = step === 0;
  const isLast = step === STEPS.length - 1;

  const previewPalette = resolveThemePalette(
    reseller.themeConfig,
    reseller.accentTheme
  );

  const storefrontUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/s/${reseller.slug}`
      : `/s/${reseller.slug}`;

  const promoMessage = `اشتراک پرسرعت و بدون قطعی ${reseller.brandName || "ما"}\nتحویل آنی و پشتیبانی سریع\n\nهمین الان آنلاین بخر:\n${storefrontUrl}`;

  const handleNext = async () => {
    if (saving) return;
    if (isFirst) {
      setStep(1);
      return;
    }
    setSaving(true);
    try {
      const ok = await onSaveStep();
      if (!ok) return;
      if (isLast) {
        onComplete();
      } else {
        setStep((s) => Math.min(STEPS.length - 1, s + 1));
      }
    } finally {
      setSaving(false);
    }
  };

  const applyProfitPreset = (margin: number) => {
    const next = reseller.retailPlans.map((plan) => {
      const minWholesale = computePlanWholesale(plan, reseller.wholesalePrices);
      return {
        ...plan,
        monthlyPrice: minWholesale + margin,
      };
    });
    onChange({ retailPlans: next });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="راهنمای قدم به قدم راه‌اندازی پنل نماینده"
    >
      <motion.div
        initial={
          shouldReduceMotion
            ? { opacity: 0 }
            : { opacity: 0, transform: "translateY(20px) scale(0.98)" }
        }
        animate={
          shouldReduceMotion
            ? { opacity: 1 }
            : { opacity: 1, transform: "translateY(0px) scale(1)" }
        }
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        className="ios-sheet-surface liquid-glass-rim w-full max-w-[460px] sm:rounded-[28px] p-5 space-y-4 max-h-[90dvh] overflow-y-auto"
      >
        {/* Top Progress & Dismiss */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="liquid-glass-btn liquid-glass-rim flex h-9 w-9 items-center justify-center text-emerald-400">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-emerald-400">
                قدم {toPersianDigits(step + 1)} از {toPersianDigits(STEPS.length)}
              </p>
              <h2 className="text-sm font-extrabold text-white">
                {current.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="بستن راهنما"
            className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center text-[#A1A1AA] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Stepper Dots */}
        <div className="grid grid-cols-5 gap-1.5">
          {STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`رفتن به مرحله ${s.id + 1}`}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                idx <= step ? "bg-emerald-400" : "bg-white/15"
              }`}
            />
          ))}
        </div>

        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          {current.subtitle}
        </p>

        {/* Step Body */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="space-y-3"
          >
            {/* STEP 0: 10-Second Mental Model */}
            {step === 0 && (
              <div className="space-y-2.5">
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-extrabold text-emerald-400">
                    ۱
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold text-white">
                      لینک فروشگاهت رو پخش می‌کنی
                    </p>
                    <p className="text-[11px] text-[#A1A1AA]">
                      مشتری وارد سایت اختصاصی شما میشه (با اسم و رنگ خودت) و پلنش رو انتخاب می‌کنه.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-extrabold text-emerald-400">
                    ۲
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold text-white">
                      پول مستقیم میاد به کارت خودت
                    </p>
                    <p className="text-[11px] text-[#A1A1AA]">
                      مشتری مبلغ فروش رو کارت به کارت می‌کنه به شماره کارت خودت و عکس فیش رو می‌فرسته.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-extrabold text-emerald-400">
                    ۳
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold text-white">
                      با ۱ کلیک تایید می‌کنی و سودت رو می‌بری
                    </p>
                    <p className="text-[11px] text-[#A1A1AA]">
                      فقط نرخ عمده از کیف پولت کم میشه و اشتراک آنی برای مشتری ساخته میشه. بقیه پول مال خودته!
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 px-3 py-2 flex items-center gap-2 text-[11px] text-emerald-300 font-bold">
                  <Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>کل راه‌اندازی کمتر از ۱ دقیقه زمان می‌بره.</span>
                </div>
              </div>
            )}

            {/* STEP 1: Brand + Live Mini Preview */}
            {step === 1 && (
              <>
                {/* Live Mini Preview */}
                <div
                  className="rounded-2xl border border-white/15 p-3 space-y-2"
                  style={{
                    backgroundColor: previewPalette.surface.bg,
                    backgroundImage: `radial-gradient(80% 50% at 50% 0%, ${previewPalette.glowRgba} 0%, transparent 100%)`,
                  }}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold text-white">
                      {reseller.brandName || "نام فروشگاه شما"}
                    </span>
                    <span dir="ltr" className="text-[10px] text-[#A1A1AA]">
                      /s/{reseller.slug}
                    </span>
                  </div>
                  <div
                    className="py-2 text-center text-[11px] font-extrabold"
                    style={{
                      borderRadius: previewPalette.radiusPill,
                      backgroundColor: previewPalette.primaryBg,
                      color: previewPalette.primaryText,
                    }}
                  >
                    پیش‌نمایش دکمه خرید مشتری
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-[#A1A1AA] block">
                    اسم برند یا کانال شما
                  </label>
                  <input
                    type="text"
                    value={reseller.brandName}
                    onChange={(e) => onChange({ brandName: e.target.value })}
                    placeholder="مثلاً آریا نت…"
                    className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] text-[#A1A1AA] block">
                    رنگ دکمه‌های فروشگاه
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(Object.keys(ACCENT_THEMES) as AccentTheme[]).map((k) => {
                      const th = ACCENT_THEMES[k];
                      const active = reseller.accentTheme === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() =>
                            onChange({
                              accentTheme: k,
                              themeConfig: {
                                surfaceMode:
                                  reseller.themeConfig?.surfaceMode ?? "obsidian",
                                glassStyle:
                                  reseller.themeConfig?.glassStyle ?? "crystal",
                                cornerStyle:
                                  reseller.themeConfig?.cornerStyle ?? "squircle",
                                layoutTemplate:
                                  reseller.themeConfig?.layoutTemplate ?? "classic",
                                accentTheme: k,
                                customAccentHex: "",
                              },
                            })
                          }
                          className={`rounded-xl py-2 px-2 text-[11px] font-bold border flex items-center justify-center gap-1.5 ${
                            active
                              ? "border-white bg-white/15 text-white"
                              : "border-white/10 text-[#A1A1AA]"
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: th.primaryBg }}
                          />
                          <span>{th.label.split(" ")[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* STEP 2: 1-Tap Profit Margin Presets + Manual Fine-Tune */}
            {step === 2 && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {PROFIT_PRESETS.map((preset) => (
                    <button
                      key={preset.margin}
                      type="button"
                      onClick={() => applyProfitPreset(preset.margin)}
                      className="liquid-glass-btn liquid-glass-rim py-2 px-1.5 text-[10px] font-extrabold text-emerald-300 text-center hover:bg-emerald-500/15"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                  {reseller.retailPlans.map((plan, idx) => {
                    const minWholesale = computePlanWholesale(
                      plan,
                      reseller.wholesalePrices
                    );
                    const profit = Math.max(0, plan.monthlyPrice - minWholesale);
                    return (
                      <div
                        key={plan.id}
                        className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-white truncate">
                            {plan.name}
                          </p>
                          <p className="text-[10px] text-emerald-400 font-bold tabular-nums mt-0.5">
                            سود شما: {formatToman(profit)} تومان
                          </p>
                        </div>
                        <input
                          type="number"
                          inputMode="numeric"
                          dir="ltr"
                          aria-label={`قیمت ${plan.name}`}
                          value={plan.monthlyPrice}
                          onChange={(e) => {
                            const next = reseller.retailPlans.map((p, i) =>
                              i === idx
                                ? { ...p, monthlyPrice: Number(e.target.value) || 0 }
                                : p
                            );
                            onChange({ retailPlans: next });
                          }}
                          className="w-28 rounded-xl bg-black/70 border border-white/20 px-2.5 py-2 text-xs font-bold text-white text-center tabular-nums"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 3: Bank Card & Support */}
            {step === 3 && (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#A1A1AA] block">
                    شماره کارت ۱۶ رقمی شما
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="numeric"
                    value={reseller.cardNumber}
                    onChange={(e) => onChange({ cardNumber: e.target.value })}
                    placeholder="62198610..."
                    className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#A1A1AA] block">
                    نام صاحب کارت (برای اطمینان مشتری موقع واریز)
                  </label>
                  <input
                    type="text"
                    value={reseller.cardHolder}
                    onChange={(e) => onChange({ cardHolder: e.target.value })}
                    placeholder="مثلاً علی رضایی…"
                    className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#A1A1AA] block">
                    آیدی پشتیبانی تلگرام شما (اختیاری)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={reseller.telegramSupportUrl || ""}
                    onChange={(e) =>
                      onChange({ telegramSupportUrl: e.target.value })
                    }
                    placeholder="https://t.me/your_id"
                    className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                  />
                </div>
              </div>
            )}

            {/* STEP 4: Launch Kit + Ready Promo + Optional Telegram Bot */}
            {step === 4 && (
              <div className="space-y-3">
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-300">
                      لینک فروشگاه شما آماده است
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(storefrontUrl);
                        setLinkCopied(true);
                      }}
                      className={`rounded-full px-3 py-1 text-[10px] font-extrabold inline-flex items-center gap-1 ${
                        linkCopied
                          ? "bg-emerald-500 text-black"
                          : "bg-white/15 text-white"
                      }`}
                    >
                      {linkCopied ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{linkCopied ? "کپی شد" : "کپی لینک"}</span>
                    </button>
                  </div>
                  <p dir="ltr" className="text-[11px] text-white/80 font-mono truncate">
                    {storefrontUrl}
                  </p>
                </div>

                {/* Ready-to-Post Promo Text */}
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(promoMessage);
                    setPromoCopied(true);
                  }}
                  className={`w-full rounded-2xl border p-3 text-right flex items-center justify-between gap-2 transition-colors duration-150 ${
                    promoCopied
                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                      : "border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Megaphone className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold">
                        {promoCopied ? "متن تبلیغ کپی شد!" : "کپی متن تبلیغ آماده برای کانال"}
                      </p>
                      <p className="text-[10px] text-[#A1A1AA] truncate">
                        متن معرفی همراه با لینک فروشگاه شما برای جذب اولین مشتری
                      </p>
                    </div>
                  </div>
                  {promoCopied ? (
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                  )}
                </button>

                {/* Collapsible Optional Telegram Bot */}
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowBotOptional((v) => !v)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-bold text-[#D4D4D8]"
                  >
                    <span>اتصال ربات تلگرام برای تایید فیش (اختیاری)</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        showBotOptional ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {showBotOptional && (
                    <div className="px-3.5 pb-3.5 space-y-2 border-t border-white/[0.07] pt-2.5">
                      <p className="text-[10px] text-[#A1A1AA] leading-relaxed">
                        تایید سفارش‌ها همین الان از داخل پنل وب هم انجام میشه؛ ولی اگه می‌خواید فیش‌ها توی تلگرام هم بیاد، توکن <span dir="ltr" className="text-white">@BotFather</span> و آیدی عددی <span dir="ltr" className="text-white">@userinfobot</span> رو وارد کنید:
                      </p>
                      <input
                        type="text"
                        dir="ltr"
                        value={reseller.telegramBotToken || ""}
                        onChange={(e) => onChange({ telegramBotToken: e.target.value })}
                        placeholder="Bot Token…"
                        className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={reseller.telegramChatId || ""}
                        onChange={(e) => onChange({ telegramChatId: e.target.value })}
                        placeholder="Chat ID (e.g. 5215123018)…"
                        className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={testingBot}
                        onClick={onTestBot}
                        className="liquid-glass-btn liquid-glass-rim w-full py-2 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                      >
                        {testingBot ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        <span>تست و اتصال ربات</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Footer Controls */}
        <div className="flex items-center gap-2 pt-1">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="liquid-glass-btn liquid-glass-rim px-3.5 py-3 text-xs font-bold text-white flex items-center gap-1"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>قبلی</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleNext}
            className="liquid-cta-primary flex-1 py-3 px-4 text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : isFirst ? (
              <>
                <span>فهمیدم، بریم برای راه‌اندازی</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : isLast ? (
              <>
                <span>شروع فروش و ورود به داشبورد</span>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                <span>ذخیره و مرحله بعد</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
