"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  Check,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Lock,
  X,
  Wrench,
  User,
  MessageCircle,
  Copy,
  ShieldCheck,
  Headphones,
} from "lucide-react";
import {
  DurationMonths,
  getDurationDiscount,
} from "@/lib/plans";
import { resolveThemePalette } from "@/lib/themes";
import type { PublicAppSettings, ManagedPlan } from "@/lib/settings-store";
import type { PublicResellerStorefront } from "@/lib/platform-store";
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
  reseller?: PublicResellerStorefront | null;
}

export function CheckoutFlow({ initialSettings, reseller }: CheckoutFlowProps) {
  const router = useRouter();
  const settings = initialSettings;

  const brandName = reseller ? reseller.brandName : settings.brandName;
  const bankCard = reseller
    ? {
        rawNumber: reseller.cardNumber,
        bankName: "کارت بانکی",
        holderName: reseller.cardHolder,
      }
    : settings.bankCard;

  const telegramSupportUrl = reseller
    ? reseller.telegramSupportUrl || ""
    : "https://t.me/mathewrepresents";
  const baleSupportUrl = reseller
    ? reseller.baleSupportUrl || ""
    : "https://ble.ir/mathewoncall2";
  const whatsappUrl = reseller ? reseller.whatsappUrl : "";
  const hasAnySupport = Boolean(telegramSupportUrl || baleSupportUrl || whatsappUrl);

  const trialEnabled = reseller
    ? reseller.trialEnabled
    : settings.trialEnabled !== false;

  const palette = resolveThemePalette(
    reseller?.themeConfig,
    reseller?.accentTheme ?? "mono"
  );

  const plansList = reseller ? reseller.retailPlans : settings.plans;
  const enabledPlans = plansList.filter((p) => p.enabled !== false);
  const defaultPlan =
    enabledPlans.find((p) => p.popular) ?? enabledPlans[0] ?? plansList[0];

  const [step, setStep] = useState<Step>(1);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    defaultPlan?.id ?? "do-unlimited"
  );
  const [duration, setDuration] = useState<DurationMonths>(3);
  const [orderType, setOrderType] = useState<OrderType>("new");
  const [showRefInput, setShowRefInput] = useState(false);
  const [referralCodeUsed, setReferralCodeUsed] = useState("");
  const [existingSubCode, setExistingSubCode] = useState("");
  const [mySubscriptions, setMySubscriptions] = useState<
    { username: string; planId: string; planName: string; remainingDays: number; statusLabel: string }[]
  >([]);
  const [selectedRenewalSub, setSelectedRenewalSub] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerPin, setCustomerPin] = useState("");
  const [receipt, setReceipt] = useState<CompressedImageResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<VpnOrder | null>(null);
  const [magicLink, setMagicLink] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Support Sheet Modal
  const [showSupportModal, setShowSupportModal] = useState(false);

  // Customer Sign-In Modal
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [hasCustomerToken, setHasCustomerToken] = useState(false);

  // Free Trial Modal
  const [showTrialModal, setShowTrialModal] = useState(false);
  const [trialPhone, setTrialPhone] = useState("");
  const [trialLoading, setTrialLoading] = useState(false);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [trialResult, setTrialResult] = useState<{
    subscriptionUrl: string;
    expiresAt: string;
  } | null>(null);

  // Secret Brand Tap Gate (5 taps = Super Admin on main, 3 taps = Reseller Login on /s/[slug])
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [adminChecking, setAdminChecking] = useState(false);

  const [showResellerLoginModal, setShowResellerLoginModal] = useState(false);
  const [resellerUserInput, setResellerUserInput] = useState("");
  const [resellerPassInput, setResellerPassInput] = useState("");
  const [resellerAuthError, setResellerAuthError] = useState<string | null>(null);
  const [resellerChecking, setResellerChecking] = useState(false);

  const storageOrderKey = reseller
    ? `pn_active_order_${reseller.slug}`
    : "pn_active_order_main";
  const accountRoute = reseller ? `/s/${reseller.slug}/account` : "/account";

  useEffect(() => {
    const token = localStorage.getItem("pn_customer_token");
    setHasCustomerToken(Boolean(token));

    const params = new URLSearchParams(window.location.search);
    const refParam = params.get("ref");
    if (refParam) {
      setReferralCodeUsed(refParam);
      setShowRefInput(true);
    }
    const renewParam = params.get("renew") === "1";
    const planParam = params.get("plan");
    const subParam = params.get("sub");

    if (token) {
      fetch("/api/customer/me", {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            d: {
              orders?: VpnOrder[];
              liveSubscriptions?: {
                username: string;
                planName: string;
                remainingDays: number;
                statusLabel: string;
              }[];
            } | null
          ) => {
            if (!d?.liveSubscriptions) {
              setHasCustomerToken(false);
              return;
            }
            const mapped = d.liveSubscriptions.map((sub) => {
              const ord = d.orders?.find(
                (o) => (o.pasarguardUsername || o.orderCode) === sub.username
              );
              return {
                username: sub.username,
                planId: ord?.planId || "do-unlimited",
                planName: sub.planName,
                remainingDays: sub.remainingDays,
                statusLabel: sub.statusLabel,
              };
            });
            setMySubscriptions(mapped);

            if (renewParam && mapped.length > 0) {
              setOrderType("renewal");
              const target =
                mapped.find((m) => m.username === subParam) ?? mapped[0];
              setSelectedRenewalSub(target.username);
              setExistingSubCode(target.username);
              const matchedPlanId = planParam || target.planId;
              if (enabledPlans.some((p) => p.id === matchedPlanId)) {
                setSelectedPlanId(matchedPlanId);
              }
            }
          }
        )
        .catch(() => {});
    }

    const savedOrderId = localStorage.getItem(storageOrderKey);
    if (savedOrderId && !renewParam) {
      fetch(`/api/orders/${savedOrderId}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { order?: VpnOrder } | null) => {
          if (d?.order && d.order.status === "pending") {
            setActiveOrder(d.order);
            setStep(3);
          } else if (d?.order && d.order.status === "approved") {
            localStorage.removeItem(storageOrderKey);
          }
        })
        .catch(() => {});
    }
  }, [storageOrderKey]);

  const handleBrandTap = () => {
    if (step !== 1) setStep(1);
    tapCountRef.current += 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);

    if (reseller) {
      if (tapCountRef.current >= 3) {
        tapCountRef.current = 0;
        setResellerUserInput(reseller.slug);
        setResellerPassInput("");
        setResellerAuthError(null);
        setShowResellerLoginModal(true);
        return;
      }
    } else if (tapCountRef.current >= 5) {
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

  const handleResellerUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resellerUserInput.trim() || !resellerPassInput.trim() || resellerChecking)
      return;
    setResellerChecking(true);
    setResellerAuthError(null);
    try {
      const res = await fetch("/api/reseller/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: resellerUserInput.trim(),
          password: resellerPassInput.trim(),
        }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setResellerAuthError(data.error || "نام کاربری یا رمز عبور اشتباه است");
        return;
      }
      localStorage.setItem("pn_reseller_token", data.token);
      setShowResellerLoginModal(false);
      router.push("/reseller");
    } catch {
      setResellerAuthError("خطا در ارتباط با سرور");
    } finally {
      setResellerChecking(false);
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
    const discount = getDurationDiscount(dur, months);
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
          resellerId: reseller?.id ?? null,
          planId: selectedPlan.id,
          planName: selectedPlan.name,
          trafficLabel: selectedPlan.trafficLabel,
          durationMonths: duration,
          amountToman: activePricing.finalPrice,
          discountToman: activePricing.discount,
          orderType,
          referralCodeUsed: referralCodeUsed || undefined,
          existingSubCode: orderType === "renewal" ? existingSubCode : undefined,
          customerPhone,
          customerPin: customerPin || undefined,
          customerContact: customerPhone,
          receiptDataUrl: receipt.dataUrl,
        }),
      });

      const data = (await res.json()) as {
        order?: VpnOrder;
        customerToken?: string;
        magicLink?: string;
        error?: string;
      };
      if (!res.ok || !data.order) {
        throw new Error(data.error || "خطا در ثبت سفارش");
      }

      if (data.customerToken) {
        localStorage.setItem("pn_customer_token", data.customerToken);
        setHasCustomerToken(true);
      }
      if (data.magicLink) setMagicLink(data.magicLink);
      localStorage.setItem(storageOrderKey, data.order.id);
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

  const handleCustomerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loggingIn) return;
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/customer/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: loginPhone,
          pin: loginPin,
          resellerId: reseller?.id ?? null,
        }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setLoginError(data.error || "خطا در ورود");
        return;
      }
      localStorage.setItem("pn_customer_token", data.token);
      setHasCustomerToken(true);
      setShowLoginModal(false);
      router.push(accountRoute);
    } catch {
      setLoginError("خطای ارتباط با سرور");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleRequestTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trialLoading) return;
    setTrialLoading(true);
    setTrialError(null);
    try {
      const res = await fetch("/api/trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: trialPhone,
          resellerId: reseller?.id ?? null,
        }),
      });
      const data = (await res.json()) as {
        trial?: { subscriptionUrl: string; expiresAt: string };
        error?: string;
      };
      if (!res.ok || !data.trial) {
        setTrialError(data.error || "خطا در دریافت تست");
        return;
      }
      setTrialResult(data.trial);
    } catch {
      setTrialError("خطای ارتباط با سرور");
    } finally {
      setTrialLoading(false);
    }
  };

  const surfaceText = palette.surface.textPrimary;
  const surfaceMuted = palette.surface.textSecondary;
  const cardRadiusStyle = { borderRadius: palette.radiusCard };
  const pillRadiusStyle = { borderRadius: palette.radiusPill };

  if (settings.maintenanceMode && !reseller) {
    return (
      <>
        <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
          <div className="liquid-glass-island liquid-glass-rim px-4 py-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={handleBrandTap}
              className="flex items-center select-none focus:outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-white.png" alt="Logo" className="h-6 w-auto object-contain" />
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
    <div
      className="min-h-dvh flex flex-col relative"
      style={
        reseller
          ? {
              backgroundColor: palette.surface.bg,
              color: surfaceText,
            }
          : undefined
      }
    >
      <Toast message={toastMsg} />

      {/* Dynamic Reseller Theme Backdrop Glow */}
      {reseller && (
        <div
          className="fixed inset-x-0 top-0 h-80 pointer-events-none z-0"
          style={{
            background: `radial-gradient(75% 60% at 50% 0%, ${palette.glowRgba} 0%, transparent 100%)`,
          }}
        />
      )}

      {/* Clean Minimal Floating Island Header */}
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div
          className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between gap-2"
          style={
            reseller && palette.surface.isLight
              ? { background: "rgba(255,255,255,0.82)", color: "#09090B" }
              : undefined
          }
        >
          <button
            type="button"
            onClick={handleBrandTap}
            className="flex items-center rounded-full px-2 py-1 text-right select-none focus:outline-none active:scale-95 transition-transform"
          >
            {reseller ? (
              reseller.logoDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={reseller.logoDataUrl}
                  alt={brandName}
                  className="h-6 w-auto max-w-[120px] object-contain select-none"
                />
              ) : (
                <span
                  className="text-[15px] font-extrabold tracking-tight"
                  style={{ color: surfaceText }}
                >
                  {brandName}
                </span>
              )
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src="/logo-white.png"
                alt="Logo"
                className="h-6 w-auto object-contain select-none"
              />
            )}
          </button>

          <div className="flex items-center gap-1.5">
            {hasAnySupport && (
              <button
                type="button"
                onClick={() => setShowSupportModal(true)}
                className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold"
                style={{ color: surfaceText }}
              >
                <Headphones className="h-3.5 w-3.5" />
                <span>پشتیبانی</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (hasCustomerToken) {
                  router.push(accountRoute);
                } else {
                  setLoginError(null);
                  setShowLoginModal(true);
                }
              }}
              className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold"
              style={{ color: surfaceText }}
            >
              <User className="h-3.5 w-3.5" />
              <span>حساب من</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pt-6 pb-36 relative z-10">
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
              {/* Calm Hero Greeting */}
              <div className="px-1 space-y-1">
                <h1
                  className="text-2xl font-extrabold tracking-tight"
                  style={{ color: surfaceText }}
                >
                  انتخاب اشتراک
                </h1>
                <p className="text-sm" style={{ color: surfaceMuted }}>
                  ساده، سریع و تحویل آنی
                </p>
              </div>

              {/* Renewal Option (ONLY visible when logged in & has subscriptions) */}
              {hasCustomerToken && mySubscriptions.length > 0 && (
                <div className="space-y-2.5">
                  <div
                    className="liquid-glass-bar liquid-glass-rim p-1.5 grid grid-cols-2 gap-1.5"
                    style={pillRadiusStyle}
                  >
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
                          onClick={() => {
                            setOrderType(item.id);
                            if (item.id === "new") {
                              setSelectedRenewalSub("");
                              setExistingSubCode("");
                            }
                          }}
                          className="relative rounded-[16px] py-2.5 text-sm font-bold transition-colors"
                          style={{
                            color: active ? palette.primaryText : surfaceMuted,
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="order-type-pill"
                              transition={{
                                type: "spring",
                                stiffness: 450,
                                damping: 34,
                              }}
                              style={{
                                borderRadius: "16px",
                                backgroundColor: palette.primaryBg,
                              }}
                              className="absolute inset-0 shadow-md"
                            />
                          )}
                          <span className="relative z-10">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {orderType === "renewal" && (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs font-bold px-1" style={{ color: surfaceText }}>
                        اشتراکی که می‌خواهید تمدید شود را انتخاب کنید:
                      </p>
                      {mySubscriptions.map((sub) => {
                        const isPicked = selectedRenewalSub === sub.username;
                        return (
                          <button
                            key={sub.username}
                            type="button"
                            onClick={() => {
                              setSelectedRenewalSub(sub.username);
                              setExistingSubCode(sub.username);
                              if (enabledPlans.some((p) => p.id === sub.planId)) {
                                setSelectedPlanId(sub.planId);
                              }
                            }}
                            style={cardRadiusStyle}
                            className={`liquid-glass-bar liquid-glass-rim w-full p-3.5 text-right flex items-center justify-between gap-2 ${
                              isPicked
                                ? "!bg-white/[0.12] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.85)]"
                                : "opacity-85"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <ShieldCheck className="h-4 w-4 shrink-0" />
                              <div>
                                <p className="text-sm font-extrabold" style={{ color: surfaceText }}>
                                  {sub.planName}
                                </p>
                                <p dir="ltr" className="text-[11px] text-right" style={{ color: surfaceMuted }}>
                                  {sub.username}
                                </p>
                              </div>
                            </div>
                            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold tabular-nums">
                              {toPersianDigits(sub.remainingDays)} روز مانده ({sub.statusLabel})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {(orderType === "new" || Boolean(selectedRenewalSub)) && (
                <>
                  {/* Clean Duration Switcher */}
                  <div className="space-y-2">
                    <div
                      className="liquid-glass-bar liquid-glass-rim p-1.5 grid grid-cols-3 gap-1.5"
                      style={pillRadiusStyle}
                    >
                      {settings.durations.map((opt) => {
                        const isSelected = duration === opt.months;
                        return (
                          <button
                            key={opt.months}
                            type="button"
                            onClick={() => setDuration(opt.months as DurationMonths)}
                            className="relative rounded-[16px] py-3 text-center transition-colors"
                            style={{
                              color: isSelected ? palette.primaryText : surfaceMuted,
                            }}
                          >
                            {isSelected && (
                              <motion.span
                                layoutId="duration-pill"
                                transition={{
                                  type: "spring",
                                  stiffness: 450,
                                  damping: 34,
                                }}
                                style={{
                                  borderRadius: "16px",
                                  backgroundColor: palette.primaryBg,
                                }}
                                className="absolute inset-0 shadow-md"
                              />
                            )}
                            <span className="relative z-10 text-sm font-extrabold">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {activePricing.discount > 0 && (
                      <p
                        className="text-xs font-semibold text-center tabular-nums"
                        style={{ color: surfaceMuted }}
                      >
                        با انتخاب {toPersianDigits(duration)} ماهه،{" "}
                        <span style={{ color: surfaceText }} className="font-extrabold">
                          {formatToman(activePricing.discount)} تومان
                        </span>{" "}
                        تخفیف می‌گیرید
                      </p>
                    )}
                  </div>

                  {/* Calm, Airy 2-Line Plan Cards */}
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
                          style={{
                            ...cardRadiusStyle,
                            ...(isSelected
                              ? {
                                  boxShadow: `inset 0 0 0 1.5px ${palette.primaryBg}, 0 12px 32px rgba(0,0,0,0.28)`,
                                }
                              : {}),
                          }}
                          className={`liquid-glass-bar liquid-glass-rim w-full px-5 py-4 text-right transition-all ${
                            isSelected ? "!bg-white/[0.11]" : "opacity-85 hover:opacity-100"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className="text-base font-extrabold"
                                  style={{ color: surfaceText }}
                                >
                                  {plan.name}
                                </span>
                                {isSelected && (
                                  <span
                                    style={{
                                      backgroundColor: palette.primaryBg,
                                      color: palette.primaryText,
                                    }}
                                    className="flex h-5 w-5 items-center justify-center rounded-full"
                                  >
                                    <Check className="h-3 w-3 stroke-[3]" />
                                  </span>
                                )}
                              </div>
                              <p className="text-xs" style={{ color: surfaceMuted }}>
                                {toPersianDigits(plan.devices)} کاربر همزمان • {plan.trafficLabel}
                              </p>
                            </div>

                            <div className="text-left shrink-0 tabular-nums">
                              {pricing.discount > 0 && (
                                <p className="text-[11px] line-through" style={{ color: surfaceMuted }}>
                                  {formatToman(pricing.baseTotal)}
                                </p>
                              )}
                              <p
                                className="text-lg font-extrabold"
                                style={{ color: surfaceText }}
                              >
                                {formatToman(pricing.finalPrice)}
                              </p>
                              <p className="text-[11px]" style={{ color: surfaceMuted }}>
                                تومان
                              </p>
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Whisper-quiet Secondary Actions */}
                  <div className="pt-1 flex items-center justify-center gap-3 text-xs">
                    {trialEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          setTrialError(null);
                          setTrialResult(null);
                          setShowTrialModal(true);
                        }}
                        className="font-semibold hover:opacity-100 opacity-80 transition"
                        style={{ color: surfaceText }}
                      >
                        تست رایگان ۲۴ ساعته
                      </button>
                    )}
                    {trialEnabled && (
                      <span style={{ color: surfaceMuted }}>•</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowRefInput((v) => !v)}
                      className="font-semibold hover:opacity-100 opacity-80 transition"
                      style={{ color: surfaceMuted }}
                    >
                      کد معرف دارید؟
                    </button>
                  </div>

                  {showRefInput && (
                    <input
                      type="text"
                      dir="ltr"
                      value={referralCodeUsed}
                      onChange={(e) => setReferralCodeUsed(e.target.value)}
                      placeholder="کد معرف (مثلاً U4A123)"
                      className="w-full rounded-2xl bg-[#0C0C0E] border border-white/15 focus:border-white focus:outline-none px-4 py-3 text-sm text-white text-center placeholder:text-[#A1A1AA]/50"
                    />
                  )}
                </>
              )}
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
              <div
                style={cardRadiusStyle}
                className="liquid-glass-bar liquid-glass-rim px-4 py-3.5 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-extrabold" style={{ color: surfaceText }}>
                    {selectedPlan.name} • {toPersianDigits(duration)} ماهه
                  </p>
                  <p className="text-sm font-bold tabular-nums mt-0.5" style={{ color: surfaceMuted }}>
                    مبلغ واریزی:{" "}
                    <span style={{ color: surfaceText }}>
                      {formatToman(activePricing.finalPrice)} تومان
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
                  style={{ color: surfaceText }}
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>تغییر بسته</span>
                </button>
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-bold px-1" style={{ color: surfaceText }}>
                  ۱. مبلغ را به این کارت واریز کنید (روی کارت بزنید تا کپی شود):
                </p>
                <BankCard
                  rawNumber={bankCard.rawNumber}
                  bankName={bankCard.bankName}
                  holderName={bankCard.holderName}
                  onCopied={() => showToast("شماره کارت کپی شد ✓")}
                />
              </div>

              <div
                style={cardRadiusStyle}
                className="liquid-glass-bar liquid-glass-rim p-4 space-y-3"
              >
                <p className="text-sm font-bold" style={{ color: surfaceText }}>
                  ۲. شماره موبایل برای دریافت اشتراک و ورود به حساب:
                </p>
                <input
                  type="tel"
                  dir="ltr"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="09123456789"
                  className="w-full rounded-2xl bg-black/70 border border-white/20 focus:border-white focus:outline-none px-4 py-3.5 text-sm text-white text-center tracking-wider placeholder:text-[#A1A1AA]/50"
                />
                <input
                  type="password"
                  dir="ltr"
                  maxLength={4}
                  value={customerPin}
                  onChange={(e) => setCustomerPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="پین ۴ رقمی دلخواه (خالی = ۴ رقم آخر موبایل)"
                  className="w-full rounded-2xl bg-black/70 border border-white/15 focus:border-white focus:outline-none px-4 py-3 text-xs text-white text-center placeholder:text-[#A1A1AA]/50"
                />
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-bold px-1" style={{ color: surfaceText }}>
                  ۳. عکس فیش واریزی را اینجا بفرستید:
                </p>
                <ReceiptUploader value={receipt} onChange={setReceipt} />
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
                magicLink={magicLink}
                onToast={showToast}
                onRetryRejected={() => {
                  setReceipt(null);
                  setStep(2);
                }}
                onStartNewOrder={() => {
                  localStorage.removeItem(storageOrderKey);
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
          <div
            style={cardRadiusStyle}
            className="liquid-glass-bottom-bar liquid-glass-rim pointer-events-auto p-3 flex items-center justify-between gap-3"
          >
            <div className="pr-2 tabular-nums">
              <p className="text-xs text-[#A1A1AA]">مبلغ نهایی</p>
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
                disabled={orderType === "renewal" && !selectedRenewalSub}
                onClick={() => {
                  setStep(2);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                style={
                  !(orderType === "renewal" && !selectedRenewalSub)
                    ? {
                        background: palette.primaryBg,
                        color: palette.primaryText,
                      }
                    : undefined
                }
                className={`flex-1 max-w-[215px] flex items-center justify-center gap-2 py-3.5 px-5 text-sm font-extrabold ${
                  orderType === "renewal" && !selectedRenewalSub
                    ? "liquid-glass-btn liquid-glass-rim text-[#A1A1AA] opacity-60 cursor-not-allowed"
                    : "liquid-cta-primary"
                }`}
              >
                <span>ادامه و پرداخت</span>
                <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!receipt || !customerPhone.trim() || submitting}
                onClick={handleSubmitOrder}
                style={
                  receipt && customerPhone.trim() && !submitting
                    ? {
                        background: palette.primaryBg,
                        color: palette.primaryText,
                      }
                    : undefined
                }
                className={`flex-1 max-w-[215px] flex items-center justify-center gap-2 py-3.5 px-5 text-sm font-extrabold ${
                  receipt && customerPhone.trim() && !submitting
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

      {/* Support Channels Modal (Clean & Uncluttered) */}
      <AnimatePresence>
        {showSupportModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowSupportModal(false);
            }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="liquid-glass-bar liquid-glass-rim w-full max-w-[350px] p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">
                  ارتباط مستقیم با پشتیبانی
                </h3>
                <button
                  type="button"
                  onClick={() => setShowSupportModal(false)}
                  className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center text-[#A1A1AA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {telegramSupportUrl && (
                <a
                  href={
                    telegramSupportUrl.startsWith("http")
                      ? telegramSupportUrl
                      : `https://t.me/${telegramSupportUrl.replace("@", "")}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="liquid-glass-btn liquid-glass-rim w-full py-3.5 px-4 flex items-center justify-center gap-2.5 text-sm font-bold text-white"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/telegram-icon.png"
                    alt="تلگرام"
                    className="h-5 w-5 rounded-full object-contain"
                  />
                  <span>پشتیبانی تلگرام</span>
                </a>
              )}

              {baleSupportUrl && (
                <a
                  href={
                    baleSupportUrl.startsWith("http")
                      ? baleSupportUrl
                      : `https://ble.ir/${baleSupportUrl.replace("@", "")}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="liquid-glass-btn liquid-glass-rim w-full py-3.5 px-4 flex items-center justify-center gap-2.5 text-sm font-bold text-white"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/bale-icon.png"
                    alt="بله"
                    className="h-5 w-5 rounded-full object-contain"
                  />
                  <span>پشتیبانی بله</span>
                </a>
              )}

              {!telegramSupportUrl && !baleSupportUrl && whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="liquid-glass-btn liquid-glass-rim w-full py-3.5 px-4 flex items-center justify-center gap-2.5 text-sm font-bold text-white"
                >
                  <MessageCircle className="h-5 w-5 text-emerald-400" />
                  <span>پشتیبانی آنلاین</span>
                </a>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Customer Login Modal */}
      <AnimatePresence>
        {showLoginModal && (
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
              onSubmit={handleCustomerLogin}
              className="liquid-glass-bar liquid-glass-rim w-full max-w-[360px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">
                  ورود به حساب من
                </h3>
                <button
                  type="button"
                  onClick={() => setShowLoginModal(false)}
                  className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center text-[#A1A1AA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="tel"
                dir="ltr"
                required
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                placeholder="شماره موبایل (09...)"
                className="w-full rounded-2xl bg-black/70 border border-white/20 px-4 py-3 text-sm text-white text-center"
              />
              <input
                type="password"
                dir="ltr"
                maxLength={4}
                required
                value={loginPin}
                onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, ""))}
                placeholder="پین ۴ رقمی (پیش‌فرض: ۴ رقم آخر موبایل)"
                className="w-full rounded-2xl bg-black/70 border border-white/20 px-4 py-3 text-xs text-white text-center"
              />
              {loginError && (
                <p className="text-xs text-white text-center">{loginError}</p>
              )}
              <button
                type="submit"
                disabled={loggingIn}
                className="liquid-cta-primary w-full py-3 text-sm font-extrabold flex items-center justify-center"
              >
                {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : "ورود به حساب"}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Free 24h Trial Modal */}
      <AnimatePresence>
        {showTrialModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="liquid-glass-bar liquid-glass-rim w-full max-w-[370px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">
                  تست رایگان ۲۴ ساعته (۱ گیگابایت)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowTrialModal(false)}
                  className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center text-[#A1A1AA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {!trialResult ? (
                <form onSubmit={handleRequestTrial} className="space-y-3">
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    شماره موبایلتون رو وارد کنید تا بلافاصله لینک تست ۲۴ ساعته براتون ساخته بشه.
                  </p>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={trialPhone}
                    onChange={(e) => setTrialPhone(e.target.value)}
                    placeholder="09123456789"
                    className="w-full rounded-2xl bg-black/70 border border-white/20 px-4 py-3 text-sm text-white text-center"
                  />
                  {trialError && (
                    <p className="text-xs text-white text-center">{trialError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={trialLoading}
                    className="liquid-cta-primary w-full py-3 text-sm font-extrabold flex items-center justify-center gap-2"
                  >
                    {trialLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <span>دریافت فوری تست رایگان</span>
                    )}
                  </button>
                </form>
              ) : (
                <div className="space-y-3 text-center">
                  <div className="inline-block rounded-2xl bg-white p-3">
                    <QRCodeSVG
                      value={trialResult.subscriptionUrl}
                      size={140}
                      bgColor="#FFFFFF"
                      fgColor="#000000"
                    />
                  </div>
                  <div
                    dir="ltr"
                    className="rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-[11px] text-white/80 font-mono truncate"
                  >
                    {trialResult.subscriptionUrl}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(trialResult.subscriptionUrl);
                      showToast("لینک تست کپی شد ✓");
                    }}
                    className="liquid-glass-btn liquid-glass-rim w-full py-2.5 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>کپی لینک تست</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTrialModal(false)}
                    className="liquid-cta-primary w-full py-3 text-xs font-extrabold"
                  >
                    ارتقا به اشتراک ماهانه
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Secret 5-Tap Super Admin Password Modal */}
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

      {/* Secret 3-Tap Reseller Login Modal */}
      <AnimatePresence>
        {showResellerLoginModal && (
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
              onSubmit={handleResellerUnlock}
              className="liquid-glass-bar liquid-glass-rim w-full max-w-[360px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-white" />
                  <h3 className="text-sm font-extrabold text-white">
                    ورود به مدیریت {brandName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowResellerLoginModal(false)}
                  className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center text-[#A1A1AA] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                dir="ltr"
                required
                value={resellerUserInput}
                onChange={(e) => setResellerUserInput(e.target.value)}
                placeholder="نام کاربری نماینده"
                className="w-full rounded-2xl bg-black/70 border border-white/20 px-4 py-3 text-sm text-white text-center"
              />
              <input
                type="password"
                autoFocus
                dir="ltr"
                required
                value={resellerPassInput}
                onChange={(e) => setResellerPassInput(e.target.value)}
                placeholder="رمز عبور..."
                className="w-full rounded-2xl bg-black/70 border border-white/20 px-4 py-3 text-sm text-white text-center tracking-widest placeholder:tracking-normal"
              />
              {resellerAuthError && (
                <p className="text-xs text-white/90 text-center font-semibold">
                  {resellerAuthError}
                </p>
              )}
              <button
                type="submit"
                disabled={resellerChecking}
                className="liquid-cta-primary w-full py-3 text-sm font-extrabold flex items-center justify-center"
              >
                {resellerChecking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "ورود به پنل نماینده"
                )}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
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
