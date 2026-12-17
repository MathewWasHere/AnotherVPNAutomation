"use client";

import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Loader2,
  Palette,
  Send,
  Sparkles,
  Tag,
  CreditCard,
  X,
} from "lucide-react";
import { ACCENT_THEMES, computePlanWholesale, type AccentTheme } from "@/lib/plans";
import { formatToman, toPersianDigits } from "@/lib/format";
import type { ManagedPlan } from "@/lib/settings-store";
import type { ResellerThemeConfig } from "@/lib/themes";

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
    id: 1,
    title: "اسم و رنگ فروشگاه",
    subtitle: "مشتری‌ها با این نام و رنگ شما رو می‌شناسن",
    icon: Palette,
  },
  {
    id: 2,
    title: "قیمت فروش و سود شما",
    subtitle: "هر چی بالاتر از کف عمده بزارید، سود خالص خودتونه",
    icon: Tag,
  },
  {
    id: 3,
    title: "کارت بانکی و پشتیبانی",
    subtitle: "واریزی مشتری‌ها مستقیم به این کارت میاد",
    icon: CreditCard,
  },
  {
    id: 4,
    title: "ربات تلگرام و شروع فروش",
    subtitle: "فیش‌ها با دکمه تایید/رد مستقیم میاد تلگرامتون",
    icon: Sparkles,
  },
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
  const shouldReduceMotion = useReducedMotion();

  if (!open) return null;

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  const handleNext = async () => {
    if (saving) return;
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
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
        className="ios-sheet-surface liquid-glass-rim w-full max-w-[460px] sm:rounded-[28px] p-5 space-y-4 max-h-[88dvh] overflow-y-auto"
      >
        {/* Top Progress & Dismiss */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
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
        <div className="grid grid-cols-4 gap-1.5">
          {STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`رفتن به مرحله ${s.id}`}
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
            transition={{ duration: 0.15 }}
            className="space-y-3"
          >
            {step === 0 && (
              <>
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

            {step === 1 && (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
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
            )}

            {step === 2 && (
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
                    نام صاحب کارت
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
                    لینک پشتیبانی تلگرام شما (اختیاری)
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

            {step === 3 && (
              <div className="space-y-2.5">
                <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5 text-[11px] text-[#D4D4D8] leading-relaxed">
                  ۱) توی تلگرام به <span dir="ltr" className="text-white font-bold">@BotFather</span> پیام بدید و با <span dir="ltr" className="text-white">/newbot</span> ربات بسازید.<br />
                  ۲) آیدی عددی خودتون رو از <span dir="ltr" className="text-white font-bold">@userinfobot</span> بگیرید و اینجا بگذارید.
                </div>
                <input
                  type="text"
                  dir="ltr"
                  value={reseller.telegramBotToken || ""}
                  onChange={(e) => onChange({ telegramBotToken: e.target.value })}
                  placeholder="توکن ربات (Bot Token)…"
                  className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={reseller.telegramChatId || ""}
                  onChange={(e) => onChange({ telegramChatId: e.target.value })}
                  placeholder="چت‌آیدی عددی (مثلاً 5215123018)…"
                  className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={testingBot}
                  onClick={onTestBot}
                  className="liquid-glass-btn liquid-glass-rim w-full py-2.5 text-xs font-bold text-white flex items-center justify-center gap-2"
                >
                  {testingBot ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>تست و اتصال خودکار ربات</span>
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Footer Controls */}
        <div className="flex items-center gap-2 pt-2">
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
            ) : isLast ? (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ذخیره، کپی لینک و شروع فروش</span>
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
