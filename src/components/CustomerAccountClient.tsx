"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Copy,
  Check,
  Gift,
  LogOut,
  QrCode,
  RefreshCw,
  Loader2,
  History,
  ShieldCheck,
  BellPlus,
} from "lucide-react";
import type { VpnOrder } from "@/lib/orders-store";
import type { SubscriptionLiveStatus } from "@/lib/pasarguard";
import { formatRelativeTimeFa, formatToman, toPersianDigits } from "@/lib/format";
import { downloadRenewalCalendarReminder } from "@/lib/calendar-reminder";
import { Toast } from "./Toast";

interface CustomerInfo {
  id: string;
  phone: string;
  resellerId: string | null;
  referralCode: string;
  bonusDaysEarned: number;
  invitedCount: number;
}

interface CustomerAccountClientProps {
  resellerId?: string | null;
  resellerSlug?: string;
  brandName?: string;
}

export function CustomerAccountClient({
  resellerId = null,
  resellerSlug,
  brandName = "anotherthing",
}: CustomerAccountClientProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const homePath = resellerSlug ? `/s/${resellerSlug}` : "/";

  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [orders, setOrders] = useState<VpnOrder[]>([]);
  const [liveSubs, setLiveSubs] = useState<SubscriptionLiveStatus[]>([]);
  const [showQrFor, setShowQrFor] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Login form
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((p) => (p === msg ? null : p));
    }, 2200);
  }, []);

  const loadMe = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const qToken = params.get("token");
      const savedToken = localStorage.getItem("pn_customer_token");
      const token = qToken || savedToken;

      const url = qToken
        ? `/api/customer/me?token=${encodeURIComponent(qToken)}`
        : "/api/customer/me";
      const res = await fetch(url, {
        cache: "no-store",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok) {
        setCustomer(null);
        return;
      }

      const data = (await res.json()) as {
        token?: string;
        customer?: CustomerInfo;
        orders?: VpnOrder[];
        liveSubscriptions?: SubscriptionLiveStatus[];
      };

      if (data.token) {
        localStorage.setItem("pn_customer_token", data.token);
      }
      if (data.customer) setCustomer(data.customer);
      if (data.orders) setOrders(data.orders);
      if (data.liveSubscriptions) setLiveSubs(data.liveSubscriptions);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/customer/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, pin, resellerId }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setLoginError(data.error || "خطا در ورود");
        return;
      }
      localStorage.setItem("pn_customer_token", data.token);
      await loadMe();
    } catch {
      setLoginError("خطای ارتباط با سرور");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("pn_customer_token");
    document.cookie = "pn_customer_token=; Max-Age=0; path=/";
    setCustomer(null);
  };

  const copyText = (text: string, msg: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    showToast(msg);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
  };

  const activeSub = liveSubs[0] ?? null;
  const latestApprovedOrder = orders.find((o) => o.status === "approved");
  const referralUrl =
    typeof window !== "undefined" && customer
      ? `${window.location.origin}${homePath}?ref=${customer.referralCode}`
      : "";

  return (
    <>
      <Toast message={toastMsg} />

      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between">
          <Link
            href={homePath}
            aria-label="بازگشت به فروشگاه"
            className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-white"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            {resellerSlug ? (
              <span>فروشگاه {brandName}</span>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src="/logo-white.png"
                alt="anotherthing"
                width={56}
                height={18}
                className="h-4 w-auto object-contain"
              />
            )}
          </Link>

          {customer && (
            <button
              type="button"
              onClick={handleLogout}
              className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#A1A1AA] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>خروج</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 pt-5 pb-16 space-y-5">
        {loading ? (
          <div className="space-y-4">
            <div className="liquid-glass-bar liquid-glass-rim p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-[14px] skeleton-shimmer shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-36 rounded-lg skeleton-shimmer" />
                  <div className="h-3 w-24 rounded-lg skeleton-shimmer" />
                </div>
              </div>
              <div className="h-2.5 w-full rounded-full skeleton-shimmer" />
              <div className="h-11 w-full rounded-[18px] skeleton-shimmer" />
            </div>
            <div className="liquid-glass-bar liquid-glass-rim p-5 space-y-3">
              <div className="h-4 w-28 rounded-lg skeleton-shimmer" />
              <div className="h-12 w-full rounded-2xl skeleton-shimmer" />
            </div>
          </div>
        ) : !customer ? (
          <form
            onSubmit={handleLogin}
            className="liquid-glass-bar liquid-glass-rim p-6 space-y-4"
          >
            <h1 className="text-lg font-extrabold text-white">
              ورود به حساب من
            </h1>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              شناسه ورود (یا آیدی دلخواه) و پین ۴ رقمی خود را وارد کنید تا اشتراک‌ها و سفارش‌های خود را ببینید.
            </p>
            <input
              type="text"
              name="handle"
              autoComplete="username"
              spellCheck={false}
              aria-label="شناسه ورود یا نام کاربری"
              dir="ltr"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="شناسه حساب (مثلاً ali99 یا at_4821)…"
              className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3.5 text-sm text-white text-center"
            />
            <input
              type="password"
              name="pin"
              inputMode="numeric"
              autoComplete="current-password"
              spellCheck={false}
              aria-label="پین ۴ رقمی"
              dir="ltr"
              maxLength={4}
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="پین ۴ رقمی (پیش‌فرض: ۱۲۳۴)…"
              className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3.5 text-sm text-white text-center tracking-widest"
            />
            <div aria-live="polite">
              {loginError && (
                <p className="text-xs font-semibold text-red-400 text-center">{loginError}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={loggingIn}
              className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center"
            >
              {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "ورود"}
            </button>
          </form>
        ) : (
          <>
            {/* 1. Active Subscription Card */}
            <section className="liquid-glass-bar liquid-glass-rim p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="liquid-glass-btn liquid-glass-rim h-10 w-10 flex items-center justify-center text-white">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-white">
                      {activeSub ? activeSub.planName : "اشتراک فعال ندارید"}
                    </h2>
                    <p dir="ltr" className="text-xs text-[#A1A1AA] text-right">
                      {customer.phone}
                    </p>
                  </div>
                </div>
                {activeSub && (
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-extrabold border ${
                      activeSub.status === "active"
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                        : activeSub.status === "expiring"
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/35"
                        : "bg-red-600/20 text-red-300 border-red-500/40"
                    }`}
                  >
                    {activeSub.statusLabel}
                  </span>
                )}
              </div>

              {activeSub ? (
                <>
                  {/* Remaining Days Progress */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#A1A1AA]">زمان باقی‌مانده</span>
                      <span className="font-extrabold text-white tabular-nums">
                        {toPersianDigits(activeSub.remainingDays)} روز از{" "}
                        {toPersianDigits(activeSub.totalDays)} روز
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                          activeSub.status === "active"
                            ? "bg-emerald-500"
                            : activeSub.status === "expiring"
                            ? "bg-amber-400"
                            : "bg-red-500"
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              4,
                              Math.round(
                                (activeSub.remainingDays / Math.max(1, activeSub.totalDays)) * 100
                              )
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <AnimatePresence>
                    {showQrFor === activeSub.subscriptionUrl && (
                      <motion.div
                        initial={
                          shouldReduceMotion
                            ? { opacity: 0 }
                            : { opacity: 0, transform: "scale(0.95)" }
                        }
                        animate={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { opacity: 1, transform: "scale(1)" }
                        }
                        exit={
                          shouldReduceMotion
                            ? { opacity: 0 }
                            : { opacity: 0, transform: "scale(0.95)" }
                        }
                        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                        className="flex flex-col items-center py-2"
                      >
                        <div className="rounded-2xl bg-white p-3">
                          <QRCodeSVG
                            value={activeSub.subscriptionUrl}
                            size={148}
                            bgColor="#FFFFFF"
                            fgColor="#000000"
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          activeSub.subscriptionUrl,
                          "لینک اشتراک کپی شد ✓",
                          "sub"
                        )
                      }
                      className="liquid-glass-btn liquid-glass-rim py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                    >
                      {copiedKey === "sub" ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedKey === "sub" ? "کپی شد ✓" : "کپی لینک اشتراک"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setShowQrFor((cur) =>
                          cur === activeSub.subscriptionUrl ? null : activeSub.subscriptionUrl
                        )
                      }
                      className="liquid-glass-btn liquid-glass-rim py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                    >
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>QR Code</span>
                    </button>
                  </div>

                  {activeSub.remainingDays <= 5 && (
                    <div className="rounded-2xl bg-amber-500/15 border border-amber-500/35 px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-amber-200">
                        {activeSub.remainingDays <= 0
                          ? "اشتراک شما منقضی شده است؛ همین حالا تمدید کنید."
                          : `فقط ${toPersianDigits(activeSub.remainingDays)} روز تا پایان اشتراک باقی مانده است.`}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const planId = latestApprovedOrder?.planId || "pro-unlimited";
                      router.push(
                        `${homePath}?renew=1&plan=${encodeURIComponent(planId)}&sub=${encodeURIComponent(activeSub.username)}`
                      );
                    }}
                    className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>تمدید با ۱ کلیک</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const renewUrl =
                        typeof window !== "undefined"
                          ? `${window.location.origin}${homePath}?renew=1`
                          : homePath;
                      downloadRenewalCalendarReminder({
                        brandName,
                        planName: activeSub.planName,
                        durationMonths: 1,
                        remainingDays: activeSub.remainingDays,
                        renewUrl,
                      });
                      showToast("یادآور تمدید به تقویم اضافه شد ✓");
                    }}
                    className="liquid-glass-btn liquid-glass-rim w-full py-2.5 text-xs font-bold text-[#A1A1AA] hover:text-white flex items-center justify-center gap-1.5"
                  >
                    <BellPlus className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>افزودن یادآور تمدید به تقویم گوشی</span>
                  </button>
                </>
              ) : (
                <Link
                  href={homePath}
                  className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center"
                >
                  خرید اشتراک جدید
                </Link>
              )}
            </section>

            {/* 2. Referral Club */}
            <section className="liquid-glass-bar liquid-glass-rim p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Gift className="h-4 w-4 text-white shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-extrabold text-white truncate">
                    باشگاه دعوت دوستان
                  </h3>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums shrink-0">
                  {toPersianDigits(customer.invitedCount)} دعوت •{" "}
                  {toPersianDigits(customer.bonusDaysEarned)} روز هدیه
                </span>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                لینک اختصاصی خودتون رو برای دوستان بفرستید؛ با هر خرید ۱۵ روز هدیه بگیرید.
              </p>
              <div
                dir="ltr"
                className="rounded-2xl bg-black/70 border border-white/15 px-3.5 py-2.5 text-xs text-white/80 font-mono truncate"
              >
                {referralUrl}
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(referralUrl, "لینک دعوت کپی شد ✓", "referral")
                }
                className="liquid-cta-primary w-full py-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                {copiedKey === "referral" ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {copiedKey === "referral"
                    ? "لینک دعوت کپی شد ✓"
                    : "کپی و اشتراک‌گذاری لینک دعوت"}
                </span>
              </button>
            </section>

            {/* 3. Order History — iOS Grouped List */}
            <section className="liquid-glass-bar liquid-glass-rim p-5 space-y-3">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-white" aria-hidden="true" />
                <h3 className="text-sm font-extrabold text-white">
                  تاریخچه سفارش‌ها
                </h3>
              </div>

              {orders.length === 0 ? (
                <p className="text-xs text-[#A1A1AA]">هنوز سفارشی ثبت نشده است.</p>
              ) : (
                <div className="divide-y divide-white/[0.08] rounded-2xl bg-white/[0.03] px-3.5">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="py-3 flex items-center gap-3"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ord.receiptDataUrl}
                        alt={`فیش ${ord.orderCode}`}
                        width={44}
                        height={44}
                        loading="lazy"
                        className="h-11 w-11 rounded-xl object-cover bg-black shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-extrabold text-white truncate">
                          {ord.planName} • {toPersianDigits(ord.durationMonths)} ماهه
                        </p>
                        <p className="text-[11px] text-[#A1A1AA] tabular-nums">
                          {formatToman(ord.amountToman)} تومان •{" "}
                          {formatRelativeTimeFa(ord.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold shrink-0 border ${
                          ord.status === "approved"
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                            : ord.status === "pending"
                            ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                            : "bg-red-600/20 text-red-300 border-red-500/40"
                        }`}
                      >
                        {ord.status === "approved"
                          ? "تایید شده"
                          : ord.status === "pending"
                          ? "در انتظار"
                          : "رد شده"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
