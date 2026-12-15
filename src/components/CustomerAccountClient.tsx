"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Copy,
  Gift,
  LogOut,
  QrCode,
  RefreshCw,
  Loader2,
  History,
  ShieldCheck,
} from "lucide-react";
import type { VpnOrder } from "@/lib/orders-store";
import type { SubscriptionLiveStatus } from "@/lib/pasarguard";
import { formatRelativeTimeFa, formatToman, toPersianDigits } from "@/lib/format";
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
  const homePath = resellerSlug ? `/s/${resellerSlug}` : "/";

  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [orders, setOrders] = useState<VpnOrder[]>([]);
  const [liveSubs, setLiveSubs] = useState<SubscriptionLiveStatus[]>([]);
  const [showQrFor, setShowQrFor] = useState<string | null>(null);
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

  const copyText = (text: string, msg: string) => {
    navigator.clipboard?.writeText(text);
    showToast(msg);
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
            className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-white"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            {resellerSlug ? (
              <span>فروشگاه {brandName}</span>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src="/logo-white.png"
                alt="Logo"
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
              <LogOut className="h-3.5 w-3.5" />
              <span>خروج</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 pt-5 pb-16 space-y-5">
        {loading ? (
          <div className="liquid-glass-bar liquid-glass-rim p-8 flex items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-white" />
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
              شماره موبایل و پین ۴ رقمی (پیش‌فرض: ۴ رقم آخر موبایل) را وارد کنید تا اشتراک‌ها و سفارش‌های خود را ببینید.
            </p>
            <input
              type="tel"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              spellCheck={false}
              aria-label="شماره موبایل"
              dir="ltr"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09123456789…"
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
              placeholder="پین ۴ رقمی…"
              className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3.5 text-sm text-white text-center tracking-widest"
            />
            <div aria-live="polite">
              {loginError && (
                <p className="text-xs text-white text-center">{loginError}</p>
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
                  <span className="rounded-full bg-white text-black px-3 py-1 text-xs font-extrabold">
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
                        className="h-full rounded-full bg-white transition-[width] duration-300 ease-out"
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

                  {showQrFor === activeSub.subscriptionUrl && (
                    <div className="flex flex-col items-center py-2">
                      <div className="rounded-2xl bg-white p-3">
                        <QRCodeSVG
                          value={activeSub.subscriptionUrl}
                          size={148}
                          bgColor="#FFFFFF"
                          fgColor="#000000"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(activeSub.subscriptionUrl, "لینک اشتراک کپی شد ✓")
                      }
                      className="liquid-glass-btn liquid-glass-rim py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>کپی لینک اشتراک</span>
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
                      <QrCode className="h-3.5 w-3.5" />
                      <span>QR Code</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const planId = latestApprovedOrder?.planId || "do-unlimited";
                      router.push(
                        `${homePath}?renew=1&plan=${encodeURIComponent(planId)}&sub=${encodeURIComponent(activeSub.username)}`
                      );
                    }}
                    className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>تمدید با ۱ کلیک</span>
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
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gift className="h-4 w-4 text-white" />
                  <h3 className="text-sm font-extrabold text-white">
                    باشگاه دعوت دوستان
                  </h3>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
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
                onClick={() => copyText(referralUrl, "لینک دعوت کپی شد ✓")}
                className="liquid-cta-primary w-full py-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>کپی و اشتراک‌گذاری لینک دعوت</span>
              </button>
            </section>

            {/* 3. Order History */}
            <section className="liquid-glass-bar liquid-glass-rim p-5 space-y-3">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-white" />
                <h3 className="text-sm font-extrabold text-white">
                  تاریخچه سفارش‌ها
                </h3>
              </div>

              {orders.length === 0 ? (
                <p className="text-xs text-[#A1A1AA]">هنوز سفارشی ثبت نشده است.</p>
              ) : (
                <div className="space-y-2.5">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex items-center gap-3"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ord.receiptDataUrl}
                        alt={ord.orderCode}
                        className="h-12 w-12 rounded-xl object-cover bg-black shrink-0"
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
                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white shrink-0">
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
