"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";
import {
  Copy,
  ExternalLink,
  Gift,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  User,
  BellPlus,
  QrCode,
} from "lucide-react";
import type { VpnOrder } from "@/lib/orders-store";
import type { PublicAppSettings } from "@/lib/settings-store";
import { formatToman, toPersianDigits } from "@/lib/format";
import { downloadRenewalCalendarReminder } from "@/lib/calendar-reminder";
import { HappGuideCard } from "./HappGuideCard";

interface LiveDeliveryScreenProps {
  initialOrder: VpnOrder;
  referralSettings: PublicAppSettings["referral"];
  approvalEtaText?: string;
  magicLink?: string | null;
  onToast: (msg: string) => void;
  onRetryRejected: () => void;
  onStartNewOrder: () => void;
}

function AppleCheckBadge() {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-400/45 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.22)]">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-4 w-4"
        aria-hidden="true"
      >
        <path
          d="M5.5 12.5L9.75 16.75L18.5 7.5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function LiveDeliveryScreen({
  initialOrder,
  referralSettings,
  approvalEtaText,
  magicLink,
  onToast,
  onRetryRejected,
  onStartNewOrder,
}: LiveDeliveryScreenProps) {
  const [order, setOrder] = useState<VpnOrder>(initialOrder);
  const [showQr, setShowQr] = useState(false);
  const confettiFiredRef = useRef(initialOrder.status === "approved");

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  useEffect(() => {
    if (order.status !== "pending") return;

    let inFlight = false;
    let active = true;

    const pollOnce = async () => {
      if (!active || inFlight) return;
      if (typeof document !== "undefined" && document.hidden) return;
      inFlight = true;
      try {
        const res = await fetch(`/api/orders/${order.id}?_t=${Date.now()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { order?: VpnOrder };
        if (active && data.order) {
          setOrder(data.order);
        }
      } catch {
        // Ignore transient drops
      } finally {
        inFlight = false;
      }
    };

    void pollOnce();
    const timer = setInterval(pollOnce, 1000);
    const onVisibility = () => {
      if (!document.hidden) void pollOnce();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [order.id, order.status]);

  useEffect(() => {
    if (order.status === "approved" && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      confetti({
        particleCount: 65,
        spread: 65,
        origin: { y: 0.58 },
        colors: ["#FFFFFF", "#D4D4D8", "#10B981"],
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

  const giftFullUrl =
    typeof window !== "undefined" && order.giftCode
      ? `${window.location.origin}/gift/${order.giftCode}`
      : order.giftCode
      ? `/gift/${order.giftCode}`
      : "";

  return (
    <div className="space-y-4 pb-16">
      {/* 3-Step Calming Progress (hidden once subscription is delivered) */}
      {!isApproved && (
        <div className="liquid-glass-bar liquid-glass-rim p-5 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#A1A1AA]">کد پیگیری سفارش</p>
            <p dir="ltr" className="text-base font-extrabold text-white tabular-nums mt-0.5">
              {toPersianDigits(order.orderCode)}
            </p>
          </div>
          <span className="liquid-glass-btn liquid-glass-rim px-3 py-1.5 text-xs font-bold text-white tabular-nums">
            {order.planName} • {toPersianDigits(order.durationMonths)} ماهه
          </span>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-3.5">
            <AppleCheckBadge />
            <div className="flex-1">
              <p className="text-sm font-extrabold text-white">۱. سفارشت ثبت شد</p>
              <p className="text-xs text-[#A1A1AA]">
                مبلغ {formatToman(order.amountToman)} تومان ثبت شد
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            {isPending ? (
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-emerald-400/15 animate-pulse" />
                <svg
                  viewBox="0 0 36 36"
                  className="h-9 w-9 animate-spin [animation-duration:1.8s]"
                  aria-hidden="true"
                >
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="rgba(16,185,129,0.22)"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M18 3a15 15 0 0 1 15 15"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.85)]" />
              </div>
            ) : isApproved ? (
              <AppleCheckBadge />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-red-500/60 bg-red-600/20 text-red-400">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </div>
            )}
            <div className="flex-1">
              <p
                className={`text-sm font-extrabold ${
                  isRejected ? "text-red-300" : "text-white"
                }`}
              >
                {isRejected
                  ? "۲. فیش نیاز به ارسال مجدد داره"
                  : `۲. داریم فیش رو چک می‌کنیم (${approvalEtaText || "زیر ۲ دقیقه"})`}
              </p>
              <p className="text-xs text-[#A1A1AA]">
                {isPending
                  ? "می‌تونی این صفحه رو ببندی؛ توی «حساب من» هم همیشه در دسترسه"
                  : isApproved
                  ? "فیش تایید شد ✓"
                  : order.rejectionReason || "لطفاً عکس واضح‌تری بفرستید"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,box-shadow,color] duration-200 ${
                isApproved
                  ? "bg-emerald-500 border-emerald-400 text-black shadow-[0_0_24px_rgba(16,185,129,0.45)]"
                  : "bg-white/5 border-white/15 text-[#A1A1AA]"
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
                className={`text-sm font-extrabold ${
                  isApproved ? "text-white" : "text-[#A1A1AA]"
                }`}
              >
                ۳. تحویل آنی اشتراک
              </p>
              <p className="text-xs text-[#A1A1AA]">
                {isApproved
                  ? "اشتراکت آماده‌ست، از دکمه‌های زیر وصل شو!"
                  : "به محض تایید، لینک و QR Code همین‌جا ظاهر میشه"}
              </p>
            </div>
          </div>

          {isPending && (
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                حتی اگر فردا برگردی، همین سایت یا لینک پیگیری مستقیم اشتراکت رو نشون می‌ده.
              </p>
              <button
                type="button"
                onClick={() => {
                  const trackingUrl =
                    typeof window !== "undefined"
                      ? `${window.location.origin}/sub/${order.id}`
                      : `/sub/${order.id}`;
                  copyText(trackingUrl, "لینک پیگیری سفارش کپی شد ✓");
                }}
                className="liquid-glass-btn liquid-glass-rim shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>کپی لینک پیگیری</span>
              </button>
            </div>
          )}
        </div>

        {order.customerPhone && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] text-[#A1A1AA]">شناسه ورود به حساب شما</p>
              <p dir="ltr" className="text-xs font-extrabold text-white truncate">
                {order.customerPhone}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                copyText(order.customerPhone!, "شناسه ورود کپی شد ✓")
              }
              className="liquid-glass-btn liquid-glass-rim shrink-0 px-2.5 py-1.5 text-[11px] font-bold text-white inline-flex items-center gap-1"
            >
              <Copy className="h-3 w-3" aria-hidden="true" />
              <span>کپی شناسه</span>
            </button>
          </div>
        )}

        {magicLink && (
          <Link
            href={magicLink}
            className="liquid-glass-btn liquid-glass-rim w-full py-2.5 px-4 flex items-center justify-center gap-2 text-xs font-bold text-white"
          >
            <User className="h-3.5 w-3.5" />
            <span>ورود خودکار به «حساب من»</span>
          </Link>
        )}
        </div>
      )}

      {/* Rejected Action */}
      {isRejected && (
        <motion.div
          initial={{ opacity: 0, transform: "translateY(8px)" }}
          animate={{ opacity: 1, transform: "translateY(0px)" }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="liquid-glass-bar liquid-glass-rim border border-red-500/35 bg-red-600/10 p-4 space-y-3"
        >
          <p className="text-xs text-red-200 font-semibold leading-relaxed">
            {order.rejectionReason}
          </p>
          <button
            type="button"
            onClick={onRetryRejected}
            className="liquid-cta-primary w-full flex items-center justify-center gap-2 font-extrabold text-sm py-3.5"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>ارسال مجدد عکس فیش</span>
          </button>
        </motion.div>
      )}

      {/* Approved Delivery */}
      <AnimatePresence>
        {isApproved && order.subscriptionUrl && (
          <motion.div
            initial={{ opacity: 0, transform: "translateY(12px) scale(0.96)" }}
            animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
            transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-4"
          >
            {/* Gift Link Card if purchased as Gift */}
            {order.isGift && order.giftCode && (
              <div className="liquid-glass-bar liquid-glass-rim p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="liquid-glass-btn liquid-glass-rim h-10 w-10 flex items-center justify-center text-white">
                    <Gift className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      لینک هدیه اختصاصی آماده است!
                    </h3>
                    <p className="text-xs text-[#A1A1AA]">
                      این لینک رو برای دوستت بفرست تا با باز کردن کادو اشتراکش رو ببینه
                    </p>
                  </div>
                </div>
                <div
                  dir="ltr"
                  className="rounded-2xl bg-black/70 border border-white/15 px-3.5 py-2.5 text-xs text-white/80 font-mono truncate"
                >
                  {giftFullUrl}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(giftFullUrl, "لینک هدیه کپی شد ✓")}
                    className="liquid-cta-primary py-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>کپی لینک هدیه</span>
                  </button>
                  <Link
                    href={`/gift/${order.giftCode}`}
                    className="liquid-glass-btn liquid-glass-rim py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                  >
                    <span>پیش‌نمایش هدیه</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}

            <div className="liquid-glass-bar liquid-glass-rim p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-white">
                  اشتراک اختصاصی شما آماده است
                </h2>
                <span className="rounded-full bg-emerald-500/20 border border-emerald-500/35 px-3 py-0.5 text-[11px] font-extrabold text-emerald-300">
                  فعال
                </span>
              </div>

              <div
                dir="ltr"
                className="rounded-2xl bg-black/70 border border-white/15 px-3.5 py-3 text-xs text-white/80 font-mono truncate select-all"
              >
                {order.subscriptionUrl}
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText(order.subscriptionUrl!, "لینک اشتراک کپی شد؛ در Happ ایمپورت کنید ✓")
                  }
                  className="liquid-cta-primary w-full flex items-center justify-center gap-2 py-3.5 text-sm font-extrabold"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>کپی لینک اشتراک</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQr((prev) => !prev)}
                    className="liquid-glass-btn liquid-glass-rim flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-white/90"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showQr ? "بستن QR" : "نمایش QR"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const renewUrl =
                        typeof window !== "undefined"
                          ? `${window.location.origin}/account`
                          : "/account";
                      downloadRenewalCalendarReminder({
                        brandName: "anotherthing",
                        planName: order.planName,
                        durationMonths: order.durationMonths,
                        renewUrl,
                      });
                      onToast("یادآور تمدید برای ۲ روز قبل از پایان اشتراک دانلود شد ✓");
                    }}
                    className="liquid-glass-btn liquid-glass-rim flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-white/90"
                  >
                    <BellPlus className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>یادآور تقویم</span>
                  </button>
                </div>

                {showQr && (
                  <div className="flex flex-col items-center justify-center py-2">
                    <div className="rounded-2xl bg-white p-3.5 shadow-lg">
                      <QRCodeSVG
                        value={order.subscriptionUrl}
                        size={156}
                        level="M"
                        bgColor="#FFFFFF"
                        fgColor="#000000"
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-[#A1A1AA]">
                      اسکن با دوربین داخل برنامه Happ
                    </p>
                  </div>
                )}
              </div>
            </div>

            <HappGuideCard />

            {referralSettings.enabled && (
              <div className="liquid-glass-bar liquid-glass-rim px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Gift className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <p className="text-xs font-bold text-white truncate">
                    {referralSettings.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `${typeof window !== "undefined" ? window.location.origin : ""}/?ref=${order.referralCode || "AT-VIP"}`,
                      "لینک دعوت کپی شد ✓"
                    )
                  }
                  className="liquid-glass-btn liquid-glass-rim shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>کپی لینک دعوت</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onStartNewOrder}
              className="w-full text-center text-xs text-[#A1A1AA] hover:text-white py-2 transition"
            >
              ثبت سفارش جدید
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
