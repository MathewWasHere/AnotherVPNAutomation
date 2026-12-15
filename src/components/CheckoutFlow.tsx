"use client";

import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  Check,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Lock,
  X,
  Wrench,
} from "lucide-react";
import { DurationMonths } from "@/lib/plans";
import type { PublicAppSettings, ManagedPlan } from "@/lib/settings-store";
import { formatToman, toPersianDigits } from "@/lib/format";
import { CompressedImageResult } from "@/lib/image-compress";
import type { OrderType, VpnOrder } from "@/lib/orders-store";
import { Toast } from "./Toast";
import { BankCard } from "./BankCard";
import { ReceiptUploader } from "./ReceiptUploader";
import { LiveDeliveryScreen } from "./LiveDeliveryScreen";

type Step = 1 | 2 | 3;

interface CheckoutFlowProps {
  initialSettings: PublicAppSettings;
}

export function CheckoutFlow({ initialSettings }: CheckoutFlowProps) {
  const router = useRouter();
  const [settings] = useState<PublicAppSettings>(initialSettings);

  const enabledPlans = settings.plans.filter((p) => p.enabled !== false);
  const defaultPlan =
    enabledPlans.find((p) => p.popular) ?? enabledPlans[0] ?? settings.plans[0];

  const [step, setStep] = useState<Step>(1);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    defaultPlan?.id ?? "pro-100"
  );
  const [duration, setDuration] = useState<DurationMonths>(3);
  const [orderType, setOrderType] = useState<OrderType>("new");
  const [existingSubCode, setExistingSubCode] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [receipt, setReceipt] = useState<CompressedImageResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<VpnOrder | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // 5-Tap Secret Admin Gate
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [adminChecking, setAdminChecking] = useState(false);

  const handleBrandTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);

    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      setAdminPasswordInput("");
      setAdminAuthError(null);
      setShowAdminModal(true);
      return;
    }

    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, 2200);
  };

  const handleAdminUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPasswordInput.trim() || adminChecking) return;
    setAdminChecking(true);
    setAdminAuthError(null);

    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPasswordInput.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setAdminAuthError(data.error || "رمز عبور اشتباه است");
        return;
      }

      sessionStorage.setItem("anothervpn_admin_pw", adminPasswordInput.trim());
      setShowAdminModal(false);
      router.push("/admin/orders");
    } catch {
      setAdminAuthError("خطا در ارتباط با سرور");
    } finally {
      setAdminChecking(false);
    }
  };

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const calcPrice = (plan: ManagedPlan, months: DurationMonths) => {
    const baseTotal = plan.monthlyPrice * months;
    const dur =
      settings.durations.find((d) => d.months === months) ?? settings.durations[0];
    const discount = (dur?.discountPerMonth ?? 0) * months;
    return {
      baseTotal,
      discount,
      finalPrice: Math.max(0, baseTotal - discount),
    };
  };

  const selectedPlan =
    enabledPlans.find((p) => p.id === selectedPlanId) ?? defaultPlan;
  const activePricing = selectedPlan
    ? calcPrice(selectedPlan, duration)
    : { baseTotal: 0, discount: 0, finalPrice: 0 };

  const handleSubmitOrder = async () => {
    if (!receipt || submitting || !selectedPlan) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlan.id,
          planName: selectedPlan.name,
          trafficLabel: selectedPlan.trafficLabel,
          durationMonths: duration,
          amountToman: activePricing.finalPrice,
          discountToman: activePricing.discount,
          orderType,
          existingSubCode: orderType === "renewal" ? existingSubCode : undefined,
          customerContact: customerContact || undefined,
          receiptDataUrl: receipt.dataUrl,
        }),
      });

      const data = (await res.json()) as { order?: VpnOrder; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error || "خطا در ثبت سفارش");
      }

      setActiveOrder(data.order);
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "خطا در ارتباط با سرور"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (settings.maintenanceMode) {
    return (
      <>
        <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
          <div className="liquid-glass-island liquid-glass-rim px-4 py-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={handleBrandTap}
              className="text-base font-extrabold tracking-tight text-white select-none focus:outline-none"
            >
              {settings.brandName}
            </button>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#A1A1AA]">
              در حال بروزرسانی
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-5 pb-16">
          <div className="liquid-glass-bar liquid-glass-rim p-7 text-center space-y-3 w-full">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white">
              <Wrench className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-extrabold text-white">
              سایت موقتاً در حال بروزرسانی است
            </h2>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              {settings.maintenanceMessage}
            </p>
          </div>
        </main>

        {/* Secret Admin Modal */}
        <AnimatePresence>
          {showAdminModal && (
            <AdminPasswordModal
              password={adminPasswordInput}
              onPasswordChange={setAdminPasswordInput}
              error={adminAuthError}
              loading={adminChecking}
              onSubmit={handleAdminUnlock}
              onClose={() => setShowAdminModal(false)}
            />
          )}
        </AnimatePresence>
      </>
    );
  }

  return (
    <>
      <Toast message={toastMsg} />

      {/* Floating Liquid Glass Island Header */}
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div
          className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between"
          style={{ ["--outer-radius" as string]: "9999px", ["--padding" as string]: "6px" }}
        >
          {/* Secret 5-Tap Brand Trigger */}
          <button
            type="button"
            onClick={handleBrandTap}
            className="flex items-center gap-2.5 rounded-full px-2.5 py-1 text-right select-none focus:outline-none active:scale-95 transition-transform"
          >
            <span className="h-2 w-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
            <span dir="ltr" className="text-[15px] font-extrabold tracking-tight text-white">
              {settings.brandName}
            </span>
          </button>

          {/* Clear Step Indicator for 60yo-friendly clarity */}
          <span className="rounded-[calc(9999px-6px)] bg-white/10 border border-white/10 px-3 py-1 text-xs font-bold text-white tabular-nums">
            مرحله {toPersianDigits(step)} از ۳
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pt-5 pb-36">
        <AnimatePresence mode="wait" initial={false}>
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-6"
            >
              {/* Simple, Welcoming Intro */}
              <div className="px-1 space-y-1">
                <h1 className="text-xl font-extrabold text-white">
                  خرید سریع اشتراک
                </h1>
                <p className="text-sm text-[#A1A1AA]">
                  فقط بسته مورد نظرتون رو انتخاب کنید و دکمه پایین رو بزنید
                </p>
              </div>

              {/* 1. New or Renewal */}
              <div className="space-y-2.5">
                <label className="text-sm font-bold text-white px-1 block">
                  ۱. اشتراک جدید می‌خواهید یا تمدید؟
                </label>
                <div className="liquid-glass-bar liquid-glass-rim p-1.5 grid grid-cols-2 gap-1.5 !rounded-[22px]">
                  {(
                    [
                      { id: "new", label: "اشتراک جدید" },
                      { id: "renewal", label: "تمدید اشتراک قبلی" },
                    ] as const
                  ).map((item) => {
                    const active = orderType === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setOrderType(item.id)}
                        className={`relative rounded-[16px] py-3 text-sm font-bold transition-colors ${
                          active ? "text-black" : "text-[#A1A1AA] hover:text-white"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="order-type-pill"
                            transition={{
                              type: "spring",
                              stiffness: 450,
                              damping: 34,
                            }}
                            style={{ cornerShape: "squircle" } as React.CSSProperties}
                            className="absolute inset-0 rounded-[16px] bg-white shadow-md"
                          />
                        )}
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {orderType === "renewal" && (
                  <input
                    type="text"
                    value={existingSubCode}
                    onChange={(e) => setExistingSubCode(e.target.value)}
                    placeholder="کد اشتراک قبلی را بنویسید (اختیاری)"
                    className="w-full rounded-2xl bg-[#0C0C0E] border border-white/15 focus:border-white focus:outline-none px-4 py-3.5 text-sm text-white placeholder:text-[#A1A1AA]/60"
                  />
                )}
              </div>

              {/* 2. Duration Selector */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <label className="text-sm font-bold text-white">
                    ۲. چند ماهه باشد؟
                  </label>
                  {activePricing.discount > 0 && (
                    <span className="rounded-full bg-white/12 border border-white/20 px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
                      {formatToman(activePricing.discount)} تومان تخفیف
                    </span>
                  )}
                </div>

                <div className="liquid-glass-bar liquid-glass-rim p-1.5 grid grid-cols-3 gap-1.5 !rounded-[22px]">
                  {settings.durations.map((opt) => {
                    const isSelected = duration === opt.months;
                    return (
                      <button
                        key={opt.months}
                        type="button"
                        onClick={() => setDuration(opt.months as DurationMonths)}
                        className={`relative rounded-[16px] py-3 text-center transition-colors ${
                          isSelected
                            ? "text-black"
                            : "text-[#A1A1AA] hover:text-white"
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="duration-pill"
                            transition={{
                              type: "spring",
                              stiffness: 450,
                              damping: 34,
                            }}
                            style={{ cornerShape: "squircle" } as React.CSSProperties}
                            className="absolute inset-0 rounded-[16px] bg-white shadow-md"
                          />
                        )}
                        <span className="relative z-10 text-sm font-extrabold">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Plan Selection */}
              <div className="space-y-3">
                <label className="text-sm font-bold text-white px-1 block">
                  ۳. حجم بسته را انتخاب کنید:
                </label>

                <div className="space-y-3">
                  {enabledPlans.map((plan) => {
                    const isSelected = plan.id === selectedPlan?.id;
                    const pricing = calcPrice(plan, duration);

                    return (
                      <motion.button
                        key={plan.id}
                        type="button"
                        whileTap={{ scale: 0.985 }}
                        onClick={() => setSelectedPlanId(plan.id)}
                        className={`liquid-glass-bar liquid-glass-rim w-full p-4 text-right transition-all ${
                          isSelected
                            ? "!bg-white/[0.11] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.85),0_12px_32px_rgba(255,255,255,0.08)]"
                            : "opacity-85 hover:opacity-100"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                isSelected
                                  ? "bg-white border-white text-black"
                                  : "border-white/30"
                              }`}
                            >
                              {isSelected && (
                                <Check className="h-4 w-4 stroke-[3]" />
                              )}
                            </div>

                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-base font-extrabold text-white">
                                  {plan.name}
                                </span>
                                <span className="text-sm font-bold text-[#A1A1AA]">
                                  • {plan.trafficLabel}
                                </span>
                                {plan.popular && (
                                  <span className="rounded-full bg-white text-black px-2.5 py-0.5 text-[11px] font-extrabold">
                                    پیشنهادی
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#A1A1AA]">
                                {toPersianDigits(plan.devices)} دستگاه همزمان •{" "}
                                {plan.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="text-left shrink-0 tabular-nums">
                            {pricing.discount > 0 && (
                              <p className="text-xs text-[#A1A1AA] line-through">
                                {formatToman(pricing.baseTotal)}
                              </p>
                            )}
                            <p className="text-base font-extrabold text-white">
                              {formatToman(pricing.finalPrice)}
                            </p>
                            <p className="text-[11px] text-[#A1A1AA]">تومان</p>
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && selectedPlan && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.18 }}
              className="space-y-5"
            >
              {/* Clear Summary Row */}
              <div className="liquid-glass-bar liquid-glass-rim px-4 py-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-white">
                    {selectedPlan.name} ({selectedPlan.trafficLabel}) •{" "}
                    {toPersianDigits(duration)} ماهه
                  </p>
                  <p className="text-sm text-[#A1A1AA] font-bold tabular-nums mt-0.5">
                    مبلغ واریزی:{" "}
                    <span className="text-white">
                      {formatToman(activePricing.finalPrice)} تومان
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>تغییر بسته</span>
                </button>
              </div>

              {/* Step 2.1: Bank Card */}
              <div className="space-y-2.5">
                <p className="text-sm font-bold text-white px-1">
                  ۱. مبلغ را به این کارت واریز کنید (برای کپی روی کارت بزنید):
                </p>
                <BankCard
                  rawNumber={settings.bankCard.rawNumber}
                  bankName={settings.bankCard.bankName}
                  holderName={settings.bankCard.holderName}
                  onCopied={() => showToast("شماره کارت کپی شد ✓")}
                />
              </div>

              {/* Step 2.2: Receipt Uploader */}
              <div className="space-y-2.5">
                <p className="text-sm font-bold text-white px-1">
                  ۲. عکس فیش واریزی را اینجا بفرستید:
                </p>
                <ReceiptUploader value={receipt} onChange={setReceipt} />
              </div>

              {/* Optional Contact */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#A1A1AA] px-1 block">
                  شماره موبایل یا آیدی تلگرام (اختیاری)
                </label>
                <input
                  type="text"
                  value={customerContact}
                  onChange={(e) => setCustomerContact(e.target.value)}
                  placeholder="مثلاً ۰۹۱۲... یا @username"
                  className="w-full rounded-2xl bg-[#0C0C0E] border border-white/15 focus:border-white focus:outline-none px-4 py-3.5 text-sm text-white placeholder:text-[#A1A1AA]/50"
                />
              </div>

              {submitError && (
                <p className="rounded-2xl bg-white/10 border border-white/25 px-4 py-3 text-xs text-white">
                  {submitError}
                </p>
              )}
            </motion.div>
          )}

          {step === 3 && activeOrder && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <LiveDeliveryScreen
                initialOrder={activeOrder}
                referralSettings={settings.referral}
                onToast={showToast}
                onRetryRejected={() => {
                  setReceipt(null);
                  setStep(2);
                }}
                onStartNewOrder={() => {
                  setActiveOrder(null);
                  setReceipt(null);
                  setStep(1);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Floating Liquid Glass Bottom Action Bar */}
      {step !== 3 && (
        <div className="fixed bottom-0 inset-x-0 z-40 mx-auto max-w-[460px] px-4 pb-safe pt-2 pointer-events-none">
          <div className="liquid-glass-bar liquid-glass-rim pointer-events-auto p-3 flex items-center justify-between gap-3">
            <div className="pr-2 tabular-nums">
              <p className="text-xs text-[#A1A1AA]">مبلغ قابل پرداخت</p>
              <p className="text-lg font-extrabold text-white">
                {formatToman(activePricing.finalPrice)}{" "}
                <span className="text-xs font-medium text-[#A1A1AA]">
                  تومان
                </span>
              </p>
            </div>

            {step === 1 ? (
              <button
                type="button"
                onClick={() => {
                  setStep(2);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="liquid-cta-primary flex-1 max-w-[215px] flex items-center justify-center gap-2 py-3.5 px-5 text-sm font-extrabold"
              >
                <span>ادامه و پرداخت</span>
                <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!receipt || submitting}
                onClick={handleSubmitOrder}
                className={`flex-1 max-w-[215px] flex items-center justify-center gap-2 py-3.5 px-5 text-sm font-extrabold ${
                  receipt && !submitting
                    ? "liquid-cta-primary"
                    : "liquid-glass-btn liquid-glass-rim text-[#A1A1AA] opacity-60 cursor-not-allowed"
                }`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>در حال ارسال...</span>
                  </>
                ) : (
                  <>
                    <span>ثبت و ارسال فیش</span>
                    <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Secret 5-Tap Admin Password Modal */}
      <AnimatePresence>
        {showAdminModal && (
          <AdminPasswordModal
            password={adminPasswordInput}
            onPasswordChange={setAdminPasswordInput}
            error={adminAuthError}
            loading={adminChecking}
            onSubmit={handleAdminUnlock}
            onClose={() => setShowAdminModal(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function AdminPasswordModal({
  password,
  onPasswordChange,
  error,
  loading,
  onSubmit,
  onClose,
}: {
  password: string;
  onPasswordChange: (v: string) => void;
  error: string | null;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-5"
    >
      <motion.form
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        onSubmit={onSubmit}
        className="liquid-glass-bar liquid-glass-rim w-full max-w-[360px] p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-white" />
            <h3 className="text-sm font-extrabold text-white">
              ورود به پنل مدیریت
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center text-[#A1A1AA] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          type="password"
          autoFocus
          dir="ltr"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          placeholder="رمز عبور مدیریت..."
          className="w-full rounded-2xl bg-black/70 border border-white/20 focus:border-white focus:outline-none px-4 py-3 text-sm text-white text-center tracking-widest placeholder:tracking-normal placeholder:text-[#A1A1AA]/50"
        />

        {error && (
          <p className="text-xs text-white/90 text-center font-semibold">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="liquid-cta-primary w-full py-3 text-sm font-extrabold flex items-center justify-center gap-2"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span>ورود</span>
          )}
        </button>
      </motion.form>
    </motion.div>
  );
}
