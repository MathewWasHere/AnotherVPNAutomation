"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  Gift,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import type { VpnOrder } from "@/lib/orders-store";
import { formatToman, toPersianDigits } from "@/lib/format";

interface LiveDeliveryScreenProps {
  initialOrder: VpnOrder;
  onToast: (msg: string) => void;
  onRetryRejected: () => void;
  onStartNewOrder: () => void;
}

export function LiveDeliveryScreen({
  initialOrder,
  onToast,
  onRetryRejected,
  onStartNewOrder,
}: LiveDeliveryScreenProps) {
  const [order, setOrder] = useState<VpnOrder>(initialOrder);
  const confettiFiredRef = useRef(initialOrder.status === "approved");

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  useEffect(() => {
    if (order.status !== "pending") return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${order.id}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { order?: VpnOrder };
        if (data.order) {
          setOrder(data.order);
        }
      } catch {
        // Ignore transient network drops on slow mobile 4G
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [order.id, order.status]);

  useEffect(() => {
    if (order.status === "approved" && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      confetti({
        particleCount: 70,
        spread: 68,
        origin: { y: 0.58 },
        colors: ["#10B981", "#34D399", "#F59E0B", "#F8FAFC"],
        disableForReducedMotion: true,
      });
    }
  }, [order.status]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    onToast(label);
  };

  const isPending = order.status === "pending";
  const isApproved = order.status === "approved";
  const isRejected = order.status === "rejected";

  return (
    <div className="space-y-4 pb-10">
      {/* 3-Step Calming Live Progress Bar */}
      <div className="glass-card rounded-2xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#94A3B8]">کد پیگیری سفارش</p>
            <p className="text-base font-bold text-[#F8FAFC] tabular-nums mt-0.5">
              {toPersianDigits(order.orderCode)}
            </p>
          </div>
          <span className="rounded-full bg-white/5 border border-white/10 px-3 py-1 text-xs font-medium text-[#94A3B8] tabular-nums">
            {order.planName} • {toPersianDigits(order.durationMonths)} ماهه
          </span>
        </div>

        {/* Progress Steps */}
        <div className="relative space-y-4">
          {/* Step 1 */}
          <div className="flex items-center gap-3.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#10B981]/20 border border-[#10B981]/50 text-[#10B981]">
              <Check className="h-4 w-4 stroke-[2.5]" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-[#F8FAFC]">۱. ثبت سفارش ✓</p>
              <p className="text-xs text-[#94A3B8]">
                مبلغ {formatToman(order.amountToman)} تومان با موفقیت ثبت شد
              </p>
            </div>
          </div>

          {/* Step 2 */}
          <div className="flex items-center gap-3.5">
            {isPending ? (
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-[#10B981]/30 animate-ping" />
                <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#10B981]/20 border border-[#10B981] text-[#10B981]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                </span>
              </div>
            ) : isApproved ? (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#10B981]/20 border border-[#10B981]/50 text-[#10B981]">
                <Check className="h-4 w-4 stroke-[2.5]" />
              </div>
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-500/20 border border-rose-500/50 text-rose-400">
                <AlertTriangle className="h-4 w-4" />
              </div>
            )}
            <div className="flex-1">
              <p
                className={`text-sm font-bold ${
                  isRejected ? "text-rose-400" : "text-[#F8FAFC]"
                }`}
              >
                {isRejected
                  ? "۲. نیاز به بررسی مجدد فیش"
                  : "۲. بررسی فیش (معمولاً زیر ۲ دقیقه)"}
              </p>
              <p className="text-xs text-[#94A3B8]">
                {isPending
                  ? "اپراتور در حال تایید واریزی شماست — صفحه را نبندید"
                  : isApproved
                  ? "فیش شما تایید شد"
                  : order.rejectionReason || "لطفاً فیش واضح‌تری ارسال کنید"}
              </p>
            </div>
          </div>

          {/* Step 3 */}
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all ${
                isApproved
                  ? "bg-[#10B981] border-[#10B981] text-[#09090B] shadow-[0_0_20px_rgba(16,185,129,0.45)]"
                  : "bg-white/5 border-white/10 text-[#94A3B8]"
              }`}
            >
              {isApproved ? (
                <Sparkles className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
            </div>
            <div className="flex-1">
              <p
                className={`text-sm font-bold ${
                  isApproved ? "text-[#10B981]" : "text-[#94A3B8]"
                }`}
              >
                ۳. تحویل آنی
              </p>
              <p className="text-xs text-[#94A3B8]">
                {isApproved
                  ? "اشتراک اختصاصی شما فعال و آماده اتصال است"
                  : "بلافاصله پس از تایید، لینک و QR Code اینجا ظاهر می‌شود"}
              </p>
            </div>
          </div>
        </div>

        {isPending && (
          <div className="rounded-xl bg-white/[0.03] border border-white/8 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span>در انتظار تایید ادمین...</span>
            <Link
              href="/admin/orders"
              target="_blank"
              className="inline-flex items-center gap-1 text-[#10B981] hover:underline font-medium"
            >
              <span>باز کردن پنل ادمین</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        )}
      </div>

      {/* Rejected Action */}
      {isRejected && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl p-4 border-rose-500/30 space-y-3"
        >
          <p className="text-xs text-rose-300 leading-relaxed">
            {order.rejectionReason}
          </p>
          <button
            type="button"
            onClick={onRetryRejected}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#10B981] text-[#09090B] font-bold text-sm py-3.5 active:scale-[0.98] transition"
          >
            <RefreshCw className="h-4 w-4" />
            <span>ارسال مجدد تصویر فیش</span>
          </button>
        </motion.div>
      )}

      {/* Approved Delivery Reveal */}
      <AnimatePresence>
        {isApproved && order.subscriptionUrl && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="space-y-4"
          >
            {/* Subscription Link + QR Card */}
            <div className="glass-card rounded-2xl p-5 border-[#10B981]/35 shadow-[0_0_32px_rgba(16,185,129,0.12)] space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                  <h2 className="text-sm font-bold text-[#F8FAFC]">
                    لینک اشتراک اختصاصی شما
                  </h2>
                </div>
                <span className="rounded-full bg-[#10B981]/15 border border-[#10B981]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981]">
                  فعال
                </span>
              </div>

              {/* QR Code */}
              <div className="flex flex-col items-center justify-center py-2">
                <div className="rounded-2xl bg-white p-3.5 shadow-lg">
                  <QRCodeSVG
                    value={order.subscriptionUrl}
                    size={148}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#09090B"
                  />
                </div>
                <p className="mt-2 text-[11px] text-[#94A3B8]">
                  اسکن در برنامه‌های v2rayNG، Streisand یا Hiddify
                </p>
              </div>

              {/* Subscription URL Box */}
              <div
                dir="ltr"
                className="rounded-xl bg-[#09090B]/80 border border-white/10 px-3.5 py-2.5 text-xs text-[#94A3B8] font-mono truncate select-all"
              >
                {order.subscriptionUrl}
              </div>

              {/* 1-Click Copy + Direct Connect Page */}
              <div className="grid grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    copyText(order.subscriptionUrl!, "لینک اشتراک کپی شد ✓")
                  }
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/12 py-3 text-sm font-semibold text-[#F8FAFC] active:scale-[0.98] transition"
                >
                  <Copy className="h-4 w-4 text-[#10B981]" />
                  <span>کپی لینک اشتراک</span>
                </button>

                <Link
                  href={`/sub/${order.id}`}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#0ea572] py-3.5 text-sm font-extrabold text-[#09090B] shadow-[0_8px_24px_rgba(16,185,129,0.28)] active:scale-[0.98] transition"
                >
                  <span>ورود به صفحه اشتراک و اتصال</span>
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Shareable Referral Card */}
            <div className="relative overflow-hidden rounded-2xl border border-[#F59E0B]/30 bg-gradient-to-br from-[#F59E0B]/12 via-[#12141A] to-[#12141A] p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B]/20 text-[#F59E0B]">
                  <Gift className="h-5 w-5" />
                </div>
                <div className="flex-1 space-y-1.5">
                  <p className="text-sm font-bold text-[#F8FAFC]">
                    دوستت رو دعوت کن، ۱۵ روز رایگان بگیر
                  </p>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    با هر خرید از طریق کد دعوت شما، ۱۵ روز اشتراک هدیه به حساب شما اضافه می‌شود.
                  </p>
                  <div className="pt-1 flex items-center gap-2">
                    <span
                      dir="ltr"
                      className="rounded-lg bg-[#09090B]/70 border border-white/10 px-2.5 py-1.5 text-xs font-bold tracking-wider text-[#F59E0B]"
                    >
                      {order.referralCode || "PARS-VIP"}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `پارس‌نت پرسرعت و بدون قطعی با کد هدیه ${order.referralCode || "PARS-VIP"}: https://parsnet.vip/?ref=${order.referralCode || "PARS-VIP"}`,
                          "لینک دعوت کپی شد ✓"
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-[#09090B] active:scale-95 transition"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>اشتراک‌گذاری</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartNewOrder}
              className="w-full text-center text-xs text-[#94A3B8] hover:text-[#F8FAFC] py-2 transition"
            >
              ثبت سفارش جدید
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
