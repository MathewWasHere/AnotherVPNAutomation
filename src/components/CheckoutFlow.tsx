"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  Check,
  ArrowLeft,
  ArrowRight,
  Loader2,
} from "lucide-react";
import {
  VPN_PLANS,
  DURATION_OPTIONS,
  DurationMonths,
  calculatePlanPricing,
} from "@/lib/plans";
import { formatToman, toPersianDigits } from "@/lib/format";
import { CompressedImageResult } from "@/lib/image-compress";
import type { OrderType, VpnOrder } from "@/lib/orders-store";
import { Toast } from "./Toast";
import { BankCard } from "./BankCard";
import { ReceiptUploader } from "./ReceiptUploader";
import { LiveDeliveryScreen } from "./LiveDeliveryScreen";

type Step = 1 | 2 | 3;

export function CheckoutFlow() {
  const [step, setStep] = useState<Step>(1);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("pro-100");
  const [duration, setDuration] = useState<DurationMonths>(3);
  const [orderType, setOrderType] = useState<OrderType>("new");
  const [existingSubCode, setExistingSubCode] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [receipt, setReceipt] = useState<CompressedImageResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<VpnOrder | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const selectedPlan =
    VPN_PLANS.find((p) => p.id === selectedPlanId) ?? VPN_PLANS[1];
  const activePricing = calculatePlanPricing(selectedPlan, duration);

  const handleSubmitOrder = async () => {
    if (!receipt || submitting) return;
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

  return (
    <>
      <Toast message={toastMsg} />

      {/* Minimalist Fintech Header */}
      <header className="px-5 pt-6 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <h1 className="text-lg font-extrabold tracking-tight text-[#F8FAFC]">
            پارس‌نت
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] border border-white/[0.07] px-2.5 py-0.5 text-[11px] font-medium text-[#94A3B8]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            تحویل زیر ۲ دقیقه
          </span>
        </div>

        <Link
          href="/admin/orders"
          className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition"
        >
          پنل ادمین
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-5 pb-32">
        <AnimatePresence mode="wait" initial={false}>
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-5"
            >
              {/* New / Renewal Segmented Control */}
              <div className="surface-card rounded-xl p-1 grid grid-cols-2 gap-1">
                {(
                  [
                    { id: "new", label: "اشتراک جدید" },
                    { id: "renewal", label: "تمدید اکانت" },
                  ] as const
                ).map((item) => {
                  const active = orderType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setOrderType(item.id)}
                      className={`relative rounded-lg py-2 text-xs font-semibold transition-colors ${
                        active
                          ? "text-[#F8FAFC]"
                          : "text-[#94A3B8] hover:text-[#F8FAFC]"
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
                          className="absolute inset-0 rounded-lg bg-white/[0.08] border border-white/[0.06]"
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
                  placeholder="کد اشتراک قبلیت (اگه داری)"
                  className="w-full rounded-xl bg-[#111216] border border-white/[0.08] focus:border-[#10B981]/60 focus:outline-none px-3.5 py-2.5 text-xs text-[#F8FAFC] placeholder:text-[#94A3B8]/50"
                />
              )}

              {/* Duration Selector + Clean Savings Pill */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#94A3B8]">
                    چند ماهه می‌خوای؟
                  </span>
                  {activePricing.discount > 0 && (
                    <span className="text-[11px] font-bold text-[#10B981] tabular-nums">
                      {formatToman(activePricing.discount)} تومان سود می‌کنی
                    </span>
                  )}
                </div>

                <div className="surface-card rounded-xl p-1 grid grid-cols-3 gap-1">
                  {DURATION_OPTIONS.map((opt) => {
                    const isSelected = duration === opt.months;
                    return (
                      <button
                        key={opt.months}
                        type="button"
                        onClick={() => setDuration(opt.months)}
                        className={`relative rounded-lg py-2.5 text-center transition-colors ${
                          isSelected
                            ? "text-[#09090B]"
                            : "text-[#94A3B8] hover:text-[#F8FAFC]"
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
                            className="absolute inset-0 rounded-lg bg-[#10B981]"
                          />
                        )}
                        <span className="relative z-10 text-xs font-bold">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clean Plan Cards */}
              <div className="space-y-2.5">
                {VPN_PLANS.map((plan) => {
                  const isSelected = plan.id === selectedPlanId;
                  const pricing = calculatePlanPricing(plan, duration);

                  return (
                    <motion.button
                      key={plan.id}
                      type="button"
                      whileTap={{ scale: 0.99 }}
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`w-full rounded-2xl p-4 text-right transition-colors duration-150 ${
                        isSelected
                          ? "bg-[#10B981]/[0.05] border-[1.5px] border-[#10B981]"
                          : "surface-card hover:border-white/[0.14]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          {/* Minimal Radio Check */}
                          <div
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              isSelected
                                ? "bg-[#10B981] border-[#10B981] text-[#09090B]"
                                : "border-white/20"
                            }`}
                          >
                            {isSelected && (
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            )}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[15px] font-bold text-[#F8FAFC]">
                                {plan.name}
                              </span>
                              <span className="text-xs font-medium text-[#94A3B8]">
                                • {plan.trafficLabel}
                              </span>
                              {plan.popular && (
                                <span className="rounded-full bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-bold text-[#F59E0B]">
                                  پرطرفدار
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#94A3B8] truncate">
                              {toPersianDigits(plan.devices)} کاربر همزمان •{" "}
                              {plan.subtitle}
                            </p>
                          </div>
                        </div>

                        {/* Tabular Price */}
                        <div className="text-left shrink-0 tabular-nums">
                          {pricing.discount > 0 && (
                            <p className="text-[11px] text-[#94A3B8]/70 line-through">
                              {formatToman(pricing.baseTotal)}
                            </p>
                          )}
                          <p className="text-[15px] font-extrabold text-[#F8FAFC]">
                            {formatToman(pricing.finalPrice)}
                          </p>
                          <p className="text-[10px] text-[#94A3B8]">تومان</p>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.18 }}
              className="space-y-5"
            >
              {/* Clean Summary Row */}
              <div className="surface-card rounded-2xl px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#F8FAFC]">
                    {selectedPlan.name} ({selectedPlan.trafficLabel}) •{" "}
                    {toPersianDigits(duration)} ماهه
                  </p>
                  <p className="text-xs text-[#10B981] font-bold tabular-nums mt-0.5">
                    {formatToman(activePricing.finalPrice)} تومان
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>تغییر</span>
                </button>
              </div>

              {/* Interactive Bank Card */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-xs font-medium text-[#94A3B8]">
                    کارت به کارت کن (بزن روش کپی شه)
                  </span>
                </div>
                <BankCard onCopied={() => showToast("شماره کارت کپی شد ✓")} />
              </div>

              {/* Receipt Uploader */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-[#94A3B8] px-0.5 block">
                  عکس فیش واریزی رو بفرست
                </span>
                <ReceiptUploader value={receipt} onChange={setReceipt} />
              </div>

              {/* Optional Contact */}
              <input
                type="text"
                value={customerContact}
                onChange={(e) => setCustomerContact(e.target.value)}
                placeholder="آیدی تلگرام یا شماره‌ت (اختیاری)"
                className="w-full rounded-xl bg-[#111216] border border-white/[0.08] focus:border-[#10B981]/60 focus:outline-none px-3.5 py-3 text-xs text-[#F8FAFC] placeholder:text-[#94A3B8]/50"
              />

              {submitError && (
                <p className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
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

      {/* Architectural Full-Bleed Sticky Thumb-Zone CTA Bar */}
      {step !== 3 && (
        <div className="fixed bottom-0 inset-x-0 z-40 mx-auto max-w-[460px] border-t border-white/[0.07] bg-[#09090B]/90 backdrop-blur-xl px-5 pt-3 pb-safe">
          <div className="flex items-center justify-between gap-4">
            <div className="tabular-nums">
              <p className="text-[11px] text-[#94A3B8]">قابل پرداخت</p>
              <p className="text-base font-extrabold text-[#F8FAFC]">
                {formatToman(activePricing.finalPrice)}{" "}
                <span className="text-xs font-medium text-[#94A3B8]">
                  تومان
                </span>
              </p>
            </div>

            {step === 1 ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setStep(2);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="flex-1 max-w-[210px] flex items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#0ea572] py-3.5 px-4 text-sm font-extrabold text-[#09090B] transition"
              >
                <span>ادامه و پرداخت</span>
                <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                disabled={!receipt || submitting}
                onClick={handleSubmitOrder}
                className={`flex-1 max-w-[210px] flex items-center justify-center gap-2 rounded-xl py-3.5 px-4 text-sm font-extrabold transition ${
                  receipt && !submitting
                    ? "bg-[#10B981] hover:bg-[#0ea572] text-[#09090B]"
                    : "bg-white/[0.08] text-[#94A3B8] cursor-not-allowed"
                }`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>در حال ثبت...</span>
                  </>
                ) : (
                  <>
                    <span>بفرست و تحویل بگیر</span>
                    <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
                  </>
                )}
              </motion.button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
