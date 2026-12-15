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
  ChevronDown,
  MessageCircle,
  Sparkles,
  Copy,
  ShieldCheck,
} from "lucide-react";
import {
  ACCENT_THEMES,
  DurationMonths,
  getDurationDiscount,
  type AccentTheme,
} from "@/lib/plans";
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
  const trialEnabled = reseller
    ? reseller.trialEnabled
    : settings.trialEnabled !== false;
  const accentTheme: AccentTheme = reseller ? reseller.accentTheme : "mono";
  const themeColors = ACCENT_THEMES[accentTheme] ?? ACCENT_THEMES.mono;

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

  // 5-Tap Secret Admin Gate (main storefront only)
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [adminChecking, setAdminChecking] = useState(false);

  const storageOrderKey = reseller
    ? `pn_active_order_${reseller.slug}`
    : "pn_active_order_main";
  const accountRoute = reseller ? `/s/${reseller.slug}/account` : "/account";

  // Restore trackingCode, customer session, and URL query params (?ref=, ?renew=)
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
    if (savedOrderId && !params.get("renew")) {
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
    if (step !== 1) {
      setStep(1);
    }
    if (reseller) return; // Never expose Super Admin gate on reseller storefront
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

  if (settings.maintenanceMode && !reseller) {
    return (
      <>
        <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
          <div className="liquid-glass-island liquid-glass-rim px-4 py-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={handleBrandTap}
              className="text-base font-extrabold tracking-tight text-white select-none focus:outline-none"
            >
              {brandName}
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
    <>
      <Toast message={toastMsg} />

      {/* Subtle Reseller Accent Ambient Glow */}
      {reseller && accentTheme !== "mono" && (
        <div
          className="fixed inset-x-0 top-0 h-72 pointer-events-none z-0"
          style={{
            background: `radial-gradient(70% 60% at 50% 0%, ${themeColors.glowRgba} 0%, transparent 100%)`,
          }}
        />
      )}

      {/* Floating Liquid Glass Island Header */}
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div
          className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between gap-2"
          style={{ ["--outer-radius" as string]: "9999px", ["--padding" as string]: "6px" }}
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
                  className="h-6 w-auto max-w-[110px] object-contain select-none"
                />
              ) : (
                <span className="text-[15px] font-extrabold tracking-tight text-white">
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
            {telegramSupportUrl && (
              <a
                href={
                  telegramSupportUrl.startsWith("http")
                    ? telegramSupportUrl
                    : `https://t.me/${telegramSupportUrl.replace("@", "")}`
                }
                target="_blank"
                rel="noopener noreferrer"
                title="پشتیبانی تلگرام"
                className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/telegram-icon.png"
                  alt="تلگرام"
                  className="h-4 w-4 rounded-full object-contain"
                />
                <span className="hidden xs:inline">تلگرام</span>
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
                title="پشتیبانی بله"
                className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/bale-icon.png"
                  alt="بله"
                  className="h-4 w-4 rounded-full object-contain"
                />
                <span className="hidden xs:inline">بله</span>
              </a>
            )}
            {!telegramSupportUrl && !baleSupportUrl && whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                <span>پشتیبانی</span>
              </a>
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
              className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white"
            >
              <User className="h-3.5 w-3.5" />
              <span>حساب من</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pt-5 pb-36 relative z-10">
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
              <div className="px-1 flex items-center justify-between gap-2">
                <div className="space-y-1">
                  <h1 className="text-xl font-extrabold text-white">
                    خرید سریع اشتراک
                  </h1>
                  <p className="text-sm text-[#A1A1AA]">
                    بسته مورد نظرتون رو انتخاب کنید و دکمه پایین رو بزنید
                  </p>
                </div>
                <span className="rounded-full bg-white/10 border border-white/10 px-2.5 py-1 text-[11px] font-bold text-[#A1A1AA] tabular-nums shrink-0">
                  مرحله ۱/۳
                </span>
              </div>

              {/* 1. New or Renewal (only shown when logged in) + Referral */}
              <div className="space-y-2.5">
                {hasCustomerToken && mySubscriptions.length > 0 && (
                  <>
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
                            onClick={() => {
                              setOrderType(item.id);
                              if (item.id === "new") {
                                setSelectedRenewalSub("");
                                setExistingSubCode("");
                              }
                            }}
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
                                style={{
                                  cornerShape: "squircle",
                                  backgroundColor: themeColors.primaryBg,
                                } as React.CSSProperties}
                                className="absolute inset-0 rounded-[16px] shadow-md"
                              />
                            )}
                            <span className="relative z-10">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {orderType === "renewal" && (
                      <div className="space-y-2 pt-1">
                        <p className="text-xs font-bold text-white px-1">
                          ابتدا اشتراکی که می‌خواهید تمدید شود را انتخاب کنید:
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
                              className={`liquid-glass-bar liquid-glass-rim w-full p-3.5 text-right flex items-center justify-between gap-2 ${
                                isPicked
                                  ? "!bg-white/[0.12] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.85)]"
                                  : "opacity-85"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <ShieldCheck className="h-4 w-4 text-white shrink-0" />
                                <div>
                                  <p className="text-sm font-extrabold text-white">
                                    {sub.planName}
                                  </p>
                                  <p dir="ltr" className="text-[11px] text-[#A1A1AA] text-right">
                                    {sub.username}
                                  </p>
                                </div>
                              </div>
                              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white tabular-nums">
                                {toPersianDigits(sub.remainingDays)} روز مانده ({sub.statusLabel})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {/* Referral Collapsible */}
                <button
                  type="button"
                  onClick={() => setShowRefInput((v) => !v)}
                  className="liquid-glass-btn liquid-glass-rim w-full py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-bold text-[#A1A1AA] hover:text-white"
                >
                  <span>کد معرف دارید؟</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      showRefInput ? "rotate-180" : ""
                    }`}
                  />
                </button>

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
              </div>

              {(orderType === "new" || Boolean(selectedRenewalSub)) && (
                <>

              {/* 2. Duration Selector */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <label className="text-sm font-bold text-white">
                    ۲. چند ماهه باشد؟
                  </label>
                  {activePricing.discount > 0 && (
                    <span
                      style={{
                        backgroundColor: themeColors.badgeBg,
                        color: themeColors.badgeText,
                      }}
                      className="rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums"
                    >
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
                            style={{
                              cornerShape: "squircle",
                              backgroundColor: themeColors.primaryBg,
                            } as React.CSSProperties}
                            className="absolute inset-0 rounded-[16px] shadow-md"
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
                  ۳. بسته خود را انتخاب کنید:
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
                              style={
                                isSelected
                                  ? {
                                      backgroundColor: themeColors.primaryBg,
                                      borderColor: themeColors.primaryBg,
                                    }
                                  : undefined
                              }
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                isSelected ? "text-black" : "border-white/30"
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
                                {plan.popular && (
                                  <span
                                    style={{
                                      backgroundColor: themeColors.primaryBg,
                                      color: themeColors.primaryText,
                                    }}
                                    className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold"
                                  >
                                    پرفروش‌ترین
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#A1A1AA]">
                                {toPersianDigits(plan.devices)} کاربر •{" "}
                                {plan.trafficLabel} • {plan.subtitle}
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

              {/* 1-Click Free Trial Pill */}
              {trialEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setTrialError(null);
                    setTrialResult(null);
                    setShowTrialModal(true);
                  }}
                  className="liquid-glass-btn liquid-glass-rim w-full py-3 px-4 flex items-center justify-center gap-2 text-xs font-bold text-white/90 hover:text-white"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>هنوز مطمئن نیستید؟ تست رایگان ۲۴ ساعته بگیرید</span>
                </button>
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
              {/* Summary */}
              <div className="liquid-glass-bar liquid-glass-rim px-4 py-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-white">
                    {selectedPlan.name} • {toPersianDigits(duration)} ماهه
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

              {/* 1. Bank Card */}
              <div className="space-y-2.5">
                <p className="text-sm font-bold text-white px-1">
                  ۱. مبلغ را به این کارت واریز کنید (روی کارت بزنید تا کپی شود):
                </p>
                <BankCard
                  rawNumber={bankCard.rawNumber}
                  bankName={bankCard.bankName}
                  holderName={bankCard.holderName}
                  onCopied={() => showToast("شماره کارت کپی شد ✓")}
                />
              </div>

              {/* 2. Phone & Optional PIN (Auto-creates Customer Account) */}
              <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
                <p className="text-sm font-bold text-white">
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

              {/* 3. Receipt Uploader */}
              <div className="space-y-2.5">
                <p className="text-sm font-bold text-white px-1">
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
          <div className="liquid-glass-bottom-bar liquid-glass-rim pointer-events-auto p-3 flex items-center justify-between gap-3">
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
                disabled={orderType === "renewal" && !selectedRenewalSub}
                onClick={() => {
                  setStep(2);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                style={
                  !(orderType === "renewal" && !selectedRenewalSub)
                    ? {
                        background: themeColors.primaryBg,
                        color: themeColors.primaryText,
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
                        background: themeColors.primaryBg,
                        color: themeColors.primaryText,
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
                  دریافت تست رایگان ۲۴ ساعته (۱ گیگابایت)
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
