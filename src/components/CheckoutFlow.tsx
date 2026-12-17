"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  Check,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Lock,
  Wrench,
  User,
  MessageCircle,
  Copy,
  ShieldCheck,
  Headphones,
  QrCode,
} from "lucide-react";
import {
  DurationMonths,
  calculatePlanPricing,
} from "@/lib/plans";
import { resolveThemePalette } from "@/lib/themes";
import type { PublicAppSettings, ManagedPlan } from "@/lib/settings-store";
import type { PublicResellerStorefront } from "@/lib/platform-store";
import { formatToman, toPersianDigits } from "@/lib/format";
import { CompressedImageResult } from "@/lib/image-compress";
import type { OrderType, VpnOrder } from "@/lib/orders-store";
import { Toast } from "./Toast";
import { BottomSheet } from "./BottomSheet";

const QRCodeSVG = dynamic(
  () => import("qrcode.react").then((m) => m.QRCodeSVG),
  { ssr: false }
);
const BankCard = dynamic(
  () => import("./BankCard").then((m) => m.BankCard),
  {
    ssr: false,
    loading: () => (
      <div className="h-[190px] w-full rounded-[26px] skeleton-shimmer" />
    ),
  }
);
const ReceiptUploader = dynamic(
  () => import("./ReceiptUploader").then((m) => m.ReceiptUploader),
  {
    ssr: false,
    loading: () => (
      <div className="h-[116px] w-full rounded-[26px] skeleton-shimmer" />
    ),
  }
);
const LiveDeliveryScreen = dynamic(
  () => import("./LiveDeliveryScreen").then((m) => m.LiveDeliveryScreen),
  {
    ssr: false,
    loading: () => (
      <div className="h-[320px] w-full rounded-[26px] skeleton-shimmer" />
    ),
  }
);
const HappGuideCard = dynamic(
  () => import("./HappGuideCard").then((m) => m.HappGuideCard),
  { ssr: false }
);

type Step = 1 | 2 | 3;

interface CheckoutFlowProps {
  initialSettings: PublicAppSettings;
  reseller?: PublicResellerStorefront | null;
}

export function CheckoutFlow({ initialSettings, reseller }: CheckoutFlowProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [settings, setSettings] = useState<PublicAppSettings>(initialSettings);

  useEffect(() => {
    if (reseller) return;
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { settings?: PublicAppSettings } | null) => {
        if (d?.settings) setSettings(d.settings);
      })
      .catch(() => {});
  }, [reseller]);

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
    reseller ? reseller.themeConfig : settings.themeConfig,
    reseller?.accentTheme ?? settings.themeConfig?.accentTheme ?? "mono"
  );

  const glassAccentHex =
    palette.primaryBg.toUpperCase() === "#FFFFFF" ||
    palette.primaryBg.toUpperCase() === "#09090B"
      ? "#10B981"
      : palette.primaryBg;

  const hexAlpha = (hex: string, alpha: number) => {
    const clean = hex.replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(16, 185, 129, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  const tintedGlassStyle = {
    background: `radial-gradient(120% 130% at 50% -15%, ${hexAlpha(glassAccentHex, 0.38)} 0%, ${hexAlpha(glassAccentHex, 0.16)} 58%, ${hexAlpha(glassAccentHex, 0.26)} 100%)`,
    border: `1px solid ${hexAlpha(glassAccentHex, 0.58)}`,
    boxShadow: `inset 0 1.5px 2px rgba(255, 255, 255, 0.38), inset 0 -1px 2px ${hexAlpha(glassAccentHex, 0.22)}, 0 8px 22px ${hexAlpha(glassAccentHex, 0.24)}`,
    color: "#FFFFFF",
  };

  const plansList = reseller ? reseller.retailPlans : settings.plans;
  const enabledPlans = plansList.filter((p) => p.enabled !== false);
  const defaultPlan =
    enabledPlans.find((p) => p.popular) ?? enabledPlans[0] ?? plansList[0];

  const [step, setStep] = useState<Step>(1);
  const [cardCopied, setCardCopied] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    defaultPlan?.id ?? "pro-unlimited"
  );
  const [duration, setDuration] = useState<DurationMonths>(1);
  const [orderType, setOrderType] = useState<OrderType>("new");
  const [showRefInput, setShowRefInput] = useState(false);
  const [referralCodeUsed, setReferralCodeUsed] = useState("");
  const [existingSubCode, setExistingSubCode] = useState("");
  const [mySubscriptions, setMySubscriptions] = useState<
    { username: string; planId: string; planName: string; remainingDays: number; statusLabel: string }[]
  >([]);
  const [selectedRenewalSub, setSelectedRenewalSub] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState(() =>
    `at_${Math.floor(1000 + Math.random() * 9000)}`
  );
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
  const [trialLoading, setTrialLoading] = useState(false);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [trialResult, setTrialResult] = useState<{
    subscriptionUrl: string;
    expiresAt: string;
  } | null>(null);
  const [trialCopied, setTrialCopied] = useState(false);
  const [showTrialQr, setShowTrialQr] = useState(false);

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

      sessionStorage.setItem("anotherthing_admin_pw", adminPasswordInput.trim());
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

  useEffect(() => {
    // Idle-prefetch Step 2 chunks so tapping "ادامه و پرداخت" is instant
    const timer = window.setTimeout(() => {
      void import("./BankCard");
      void import("./ReceiptUploader");
    }, 600);
    return () => window.clearTimeout(timer);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const globalDiscountPercent = !reseller
    ? Math.min(95, Math.max(0, Number(settings.globalDiscountPercent ?? 30)))
    : 0;
  const globalDiscountLabel =
    settings.globalDiscountLabel?.trim() || "تخفیف افتتاحیه";

  const calcPrice = (plan: ManagedPlan, months: DurationMonths) =>
    calculatePlanPricing(plan, months, settings.durations, globalDiscountPercent);

  const selectedPlan =
    enabledPlans.find((p) => p.id === selectedPlanId) ?? defaultPlan;
  const activePricing = selectedPlan
    ? calcPrice(selectedPlan, duration)
    : { baseTotal: 0, durationDiscount: 0, percentDiscount: 0, discount: 0, finalPrice: 0 };

  const handleSubmitOrder = async () => {
    if (!receipt || submitting || !selectedPlan) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const payload = JSON.stringify({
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
        customerHandle: customerPhone,
        customerPin: customerPin || undefined,
        customerContact: customerPhone,
        receiptDataUrl: receipt.dataUrl,
      });

      const sendWithRetry = async (attemptsLeft: number): Promise<Response> => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 15000);
        try {
          return await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: payload,
            signal: controller.signal,
          });
        } catch (err) {
          if (attemptsLeft > 0) {
            await new Promise((r) => setTimeout(r, 700));
            return sendWithRetry(attemptsLeft - 1);
          }
          throw err;
        } finally {
          window.clearTimeout(timer);
        }
      };

      const res = await sendWithRetry(1);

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
      const raw = err instanceof Error ? err.message : "";
      const isNetworkDrop =
        !raw ||
        /load failed|failed to fetch|networkerror|abort/i.test(raw);
      setSubmitError(
        isNetworkDrop
          ? "ارتباط اینترنت لحظه‌ای قطع شد؛ لطفاً یک بار دیگر دکمه ارسال را بزنید (در صورت روشن بودن فیلترشکن، آن را خاموش کنید)."
          : raw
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
          handle: loginPhone,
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
              aria-label="لوگو"
              className="flex items-center select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-full"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-white.png" alt="anotherthing" width={72} height={24} className="h-6 w-auto object-contain" />
            </button>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#A1A1AA]">
              در حال بروزرسانی
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-5 pb-16">
          <div className="liquid-glass-bar liquid-glass-rim p-7 text-center space-y-3 w-full">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white">
              <Wrench className="h-6 w-6" aria-hidden="true" />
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
        reseller || settings.themeConfig
          ? {
              backgroundColor: palette.surface.bg,
              color: surfaceText,
            }
          : undefined
      }
    >
      <Toast message={toastMsg} />

      {/* Dynamic Theme Backdrop Glow */}
      {(reseller ||
        (settings.themeConfig &&
          (settings.themeConfig.accentTheme !== "mono" ||
            Boolean(settings.themeConfig.customAccentHex)))) && (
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
            palette.surface.isLight
              ? { background: "rgba(255,255,255,0.82)", color: "#09090B" }
              : undefined
          }
        >
          <button
            type="button"
            onClick={handleBrandTap}
            aria-label="لوگو و بازگشت به صفحه اول"
            className="flex items-center rounded-full px-2 py-1 text-right select-none active:scale-[0.97] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            {reseller ? (
              reseller.logoDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={reseller.logoDataUrl}
                  alt={brandName}
                  width={120}
                  height={24}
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
                alt="لوگو"
                width={72}
                height={24}
                fetchPriority="high"
                className={`h-6 w-auto object-contain select-none ${
                  palette.surface.isLight ? "brightness-0" : ""
                }`}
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
                <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]" />
                </span>
                <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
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
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>حساب من</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 px-4 pb-24 relative z-10 ${
          palette.layoutTemplate === "compact" ? "pt-2" : "pt-3"
        }`}
      >
        <AnimatePresence initial={false}>
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12, ease: [0.23, 1, 0.32, 1] }}
              className={
                palette.layoutTemplate === "compact" ? "space-y-2" : "space-y-3"
              }
            >
              {/* Storefront Hero Header (supports classic, centered-hero, compact templates) */}
              {palette.layoutTemplate === "centered-hero" && reseller ? (
                <div className="px-2 pt-1 pb-1.5 flex flex-col items-center text-center gap-2">
                  {reseller.logoDataUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={reseller.logoDataUrl}
                      alt={reseller.brandName}
                      className="h-14 w-auto max-w-[180px] object-contain select-none"
                    />
                  )}
                  <div className="space-y-0.5">
                    <h1
                      className="text-lg font-extrabold tracking-tight"
                      style={{ color: surfaceText }}
                    >
                      {reseller.brandName}
                    </h1>
                    <p className="text-xs" style={{ color: surfaceMuted }}>
                      اشتراک پرسرعت • ساده و تحویل آنی
                    </p>
                  </div>
                </div>
              ) : (
                <div className="px-1 pt-0.5 flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <h1
                      className="text-[19px] font-extrabold tracking-tight leading-tight"
                      style={{ color: surfaceText }}
                    >
                      انتخاب اشتراک
                    </h1>
                    <p
                      className="text-[11px] font-medium"
                      style={{ color: surfaceMuted }}
                    >
                      ساده، سریع و بدون قطعی
                    </p>
                  </div>
                  {globalDiscountPercent > 0 ? (
                    <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 text-[10px] font-extrabold text-emerald-300 tabular-nums">
                      <span>{toPersianDigits(globalDiscountPercent)}٪</span>
                      <span>{globalDiscountLabel}</span>
                    </span>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/10 px-2.5 py-1 text-[10px] font-bold text-white/85">
                      <ShieldCheck className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                      <span>تحویل آنی</span>
                    </span>
                  )}
                </div>
              )}

              {/* Smart Renewal Reminder Banner (when any subscription is within 5 days of expiry) */}
              {(() => {
                const expiringSub = hasCustomerToken
                  ? mySubscriptions.find((s) => s.remainingDays <= 5)
                  : undefined;
                if (!expiringSub || orderType === "renewal") return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderType("renewal");
                      setSelectedRenewalSub(expiringSub.username);
                      setExistingSubCode(expiringSub.username);
                      if (
                        expiringSub.planId &&
                        enabledPlans.some((p) => p.id === expiringSub.planId)
                      ) {
                        setSelectedPlanId(expiringSub.planId);
                      }
                    }}
                    style={cardRadiusStyle}
                    className="w-full liquid-glass-bar liquid-glass-rim border border-amber-500/35 bg-amber-500/[0.07] px-3.5 py-2.5 flex items-center justify-between gap-2 text-right transition-transform duration-200 active:scale-[0.985]"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-amber-300 truncate">
                        اشتراک {expiringSub.planName} تا{" "}
                        {toPersianDigits(Math.max(0, expiringSub.remainingDays))}{" "}
                        روز دیگر تمام می‌شود
                      </p>
                      <p className="text-[10px] text-[#A1A1AA]">
                        برای تمدید سریع بدون قطعی لمس کنید
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] font-extrabold text-amber-300 flex items-center gap-1">
                      تمدید سریع
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>
                );
              })()}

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
                          className="relative rounded-[16px] py-2.5 text-sm font-bold transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                          style={{
                            color: active ? "#FFFFFF" : surfaceMuted,
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="order-type-pill"
                              transition={
                                shouldReduceMotion
                                  ? { duration: 0.05 }
                                  : { type: "spring", duration: 0.34, bounce: 0.14 }
                              }
                              style={{
                                borderRadius: "16px",
                                ...tintedGlassStyle,
                              }}
                              className="absolute inset-0 pointer-events-none"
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
                  {/* Clean Compact Duration Switcher */}
                  <div className="space-y-1.5">
                    <div
                      className="liquid-glass-bar liquid-glass-rim p-1 grid grid-cols-3 gap-1"
                      style={pillRadiusStyle}
                    >
                      {settings.durations.map((opt) => {
                        const isSelected = duration === opt.months;
                        return (
                          <button
                            key={opt.months}
                            type="button"
                            onClick={() => setDuration(opt.months as DurationMonths)}
                            className="relative rounded-[14px] py-2 text-center transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                            style={{
                              color: isSelected ? "#FFFFFF" : surfaceMuted,
                            }}
                          >
                            {isSelected && (
                              <motion.span
                                layoutId="duration-pill"
                                transition={
                                  shouldReduceMotion
                                    ? { duration: 0.05 }
                                    : { type: "spring", duration: 0.34, bounce: 0.14 }
                                }
                                style={{
                                  borderRadius: "14px",
                                  ...tintedGlassStyle,
                                }}
                                className="absolute inset-0 pointer-events-none"
                              />
                            )}
                            <span className="relative z-10 text-xs font-extrabold">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {activePricing.discount > 0 && (
                      <p
                        className="text-[11px] font-semibold text-center tabular-nums"
                        style={{ color: surfaceMuted }}
                      >
                        {globalDiscountPercent > 0 && activePricing.durationDiscount > 0 ? (
                          <>
                            با {toPersianDigits(globalDiscountPercent)}٪ {globalDiscountLabel} و تخفیف {toPersianDigits(duration)} ماهه،{" "}
                          </>
                        ) : globalDiscountPercent > 0 ? (
                          <>
                            با {toPersianDigits(globalDiscountPercent)}٪ {globalDiscountLabel}،{" "}
                          </>
                        ) : (
                          <>
                            با انتخاب {toPersianDigits(duration)} ماهه،{" "}
                          </>
                        )}
                        <span
                          className={`font-extrabold ${!reseller ? "text-emerald-400" : ""}`}
                          style={reseller ? { color: surfaceText } : undefined}
                        >
                          {formatToman(activePricing.discount)} تومان
                        </span>{" "}
                        تخفیف می‌گیرید
                      </p>
                    )}
                  </div>

                  {/* Calm Compact Plan Cards (fits cleanly without scrolling) */}
                  <div className="space-y-2">
                    {enabledPlans.map((plan) => {
                      const isSelected = plan.id === selectedPlan?.id;
                      const pricing = calcPrice(plan, duration);
                      const planKey = `${plan.id} ${plan.name}`;
                      const explicitEffect = plan.cardEffect ?? "auto";
                      const resolvedEffect =
                        explicitEffect !== "auto"
                          ? explicitEffect
                          : /ultra|اولترا/i.test(planKey)
                          ? "red-rain"
                          : /pro|پرو/i.test(planKey)
                          ? "gold-glow"
                          : /lite|لایت/i.test(planKey)
                          ? "ocean-pulse"
                          : "emerald";

                      const isUltra = resolvedEffect === "red-rain";
                      const isPro = resolvedEffect === "gold-glow";
                      const isOcean = resolvedEffect === "ocean-pulse";
                      const isViolet = resolvedEffect === "violet-aurora";
                      const isEmerald = resolvedEffect === "emerald";
                      const isNone = resolvedEffect === "none";

                      const tierBorderHex = isNone
                        ? reseller
                          ? palette.primaryBg
                          : "#FFFFFF"
                        : isUltra
                        ? "#EF4444"
                        : isPro
                        ? "#F59E0B"
                        : isOcean
                        ? "#38BDF8"
                        : isViolet
                        ? "#A855F7"
                        : "#10B981";

                      const tierBoxShadow = isNone
                        ? isSelected
                          ? `inset 0 0 0 1.5px ${tierBorderHex}, 0 10px 24px rgba(0,0,0,0.28)`
                          : undefined
                        : isSelected
                        ? isUltra
                          ? "inset 0 0 0 1.5px #EF4444, inset 0 0 22px rgba(239,68,68,0.12), 0 0 28px rgba(239,68,68,0.24)"
                          : isPro
                          ? "inset 0 0 0 1.5px #F59E0B, inset 0 0 28px rgba(245,158,11,0.18), 0 0 32px rgba(245,158,11,0.28)"
                          : isOcean
                          ? "inset 0 0 0 1.5px #38BDF8, inset 0 0 24px rgba(56,189,248,0.14), 0 0 28px rgba(56,189,248,0.24)"
                          : isViolet
                          ? "inset 0 0 0 1.5px #A855F7, inset 0 0 24px rgba(168,85,247,0.15), 0 0 28px rgba(168,85,247,0.24)"
                          : "inset 0 0 0 1.5px #10B981, 0 10px 24px rgba(0,0,0,0.28)"
                        : isUltra
                        ? "inset 0 0 0 1px rgba(239,68,68,0.28), 0 0 18px rgba(239,68,68,0.08)"
                        : isPro
                        ? "inset 0 0 0 1px rgba(245,158,11,0.34), inset 0 0 20px rgba(245,158,11,0.11), 0 0 20px rgba(245,158,11,0.12)"
                        : isOcean
                        ? "inset 0 0 0 1px rgba(56,189,248,0.3), inset 0 0 16px rgba(56,189,248,0.08)"
                        : isViolet
                        ? "inset 0 0 0 1px rgba(168,85,247,0.3), inset 0 0 16px rgba(168,85,247,0.09)"
                        : "inset 0 0 0 1px rgba(16,185,129,0.22)";

                      const tierInnerGlow = isPro
                        ? "radial-gradient(120% 100% at 85% 0%, rgba(251, 191, 36, 0.22) 0%, rgba(245, 158, 11, 0.08) 48%, transparent 100%)"
                        : isOcean
                        ? "radial-gradient(120% 100% at 85% 0%, rgba(56, 189, 248, 0.16) 0%, rgba(56, 189, 248, 0.05) 50%, transparent 100%)"
                        : isViolet
                        ? "radial-gradient(120% 100% at 85% 0%, rgba(168, 85, 247, 0.18) 0%, rgba(168, 85, 247, 0.06) 50%, transparent 100%)"
                        : isUltra
                        ? "radial-gradient(120% 100% at 85% 0%, rgba(239, 68, 68, 0.15) 0%, rgba(239, 68, 68, 0.04) 50%, transparent 100%)"
                        : isEmerald
                        ? "radial-gradient(120% 100% at 85% 0%, rgba(16, 185, 129, 0.1) 0%, transparent 60%)"
                        : undefined;

                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setSelectedPlanId(plan.id)}
                          style={{
                            ...cardRadiusStyle,
                            boxShadow: tierBoxShadow,
                            backgroundImage: tierInnerGlow,
                          }}
                          className={`liquid-glass-bar liquid-glass-rim relative overflow-hidden w-full px-4 py-3 text-right active:scale-[0.97] transition-[transform,opacity,box-shadow,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                            isSelected ? "!bg-white/[0.11]" : "opacity-90 hover:opacity-100"
                          }`}
                        >
                          {/* GPU-composited animated tier aura/particles */}
                          {isPro && (
                            <>
                              <span aria-hidden="true" className="tier-anim-gold" />
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 overflow-hidden"
                              >
                                {[
                                  { left: "14%", delay: "0s", dur: "2.3s" },
                                  { left: "31%", delay: "0.7s", dur: "2.6s" },
                                  { left: "50%", delay: "0.3s", dur: "2.1s" },
                                  { left: "68%", delay: "1.1s", dur: "2.5s" },
                                  { left: "84%", delay: "0.5s", dur: "2.4s" },
                                ].map((spark, i) => (
                                  <span
                                    key={i}
                                    className="gold-spark-particle"
                                    style={{
                                      left: spark.left,
                                      animationDelay: spark.delay,
                                      animationDuration: spark.dur,
                                    }}
                                  />
                                ))}
                              </span>
                            </>
                          )}
                          {isEmerald && (
                            <>
                              <span aria-hidden="true" className="tier-anim-emerald" />
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 overflow-hidden"
                              >
                                {[
                                  { left: "16%", delay: "0s", dur: "2.1s" },
                                  { left: "44%", delay: "0.8s", dur: "2.4s" },
                                  { left: "74%", delay: "0.4s", dur: "1.9s" },
                                  { left: "88%", delay: "1.2s", dur: "2.2s" },
                                ].map((beam, i) => (
                                  <span
                                    key={i}
                                    className="emerald-beam-particle"
                                    style={{
                                      left: beam.left,
                                      animationDelay: beam.delay,
                                      animationDuration: beam.dur,
                                    }}
                                  />
                                ))}
                              </span>
                            </>
                          )}
                          {isOcean && (
                            <span aria-hidden="true" className="tier-anim-ocean" />
                          )}

                          {/* Raining red particles for Ultra / red-rain tier */}
                          {isUltra && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 overflow-hidden"
                            >
                              {[
                                { left: "10%", delay: "0s", dur: "1.6s" },
                                { left: "24%", delay: "0.5s", dur: "1.9s" },
                                { left: "38%", delay: "0.2s", dur: "1.5s" },
                                { left: "54%", delay: "0.9s", dur: "1.75s" },
                                { left: "69%", delay: "0.35s", dur: "2.0s" },
                                { left: "82%", delay: "0.75s", dur: "1.65s" },
                                { left: "92%", delay: "0.15s", dur: "1.85s" },
                              ].map((drop, i) => (
                                <span
                                  key={i}
                                  className="ultra-rain-particle"
                                  style={{
                                    left: drop.left,
                                    animationDelay: drop.delay,
                                    animationDuration: drop.dur,
                                  }}
                                />
                              ))}
                            </span>
                          )}

                          <div className="relative z-10 flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span
                                  className="text-sm font-extrabold truncate"
                                  style={{ color: surfaceText }}
                                >
                                  {plan.name}
                                </span>
                                {plan.popular && (
                                  <>
                                    <span
                                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold border ${
                                        isUltra
                                          ? "bg-red-500/20 text-red-300 border-red-400/40"
                                          : isPro
                                          ? "bg-amber-500/20 text-amber-300 border-amber-400/45 shadow-[0_0_12px_rgba(245,158,11,0.25)]"
                                          : isOcean
                                          ? "bg-sky-500/20 text-sky-300 border-sky-400/40"
                                          : isViolet
                                          ? "bg-purple-500/20 text-purple-300 border-purple-400/40"
                                          : isEmerald
                                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                                          : "bg-white/12 text-white border-white/25"
                                      }`}
                                    >
                                      {plan.badgeText?.trim() || "محبوب‌ترین"}
                                    </span>
                                    {plan.secondaryBadgeText?.trim() && (
                                      <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold border bg-white/12 text-white border-white/25">
                                        {plan.secondaryBadgeText.trim()}
                                      </span>
                                    )}
                                  </>
                                )}
                                {isSelected && (
                                  <span
                                    style={
                                      isNone && reseller
                                        ? {
                                            backgroundColor: palette.primaryBg,
                                            color: palette.primaryText,
                                          }
                                        : undefined
                                    }
                                    className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border border-white/25 shadow-sm ${
                                      isUltra
                                        ? "bg-red-500 text-white"
                                        : isPro
                                        ? "bg-amber-400 text-black shadow-[0_0_12px_rgba(245,158,11,0.5)]"
                                        : isOcean
                                        ? "bg-sky-400 text-black"
                                        : isViolet
                                        ? "bg-purple-500 text-white"
                                        : isEmerald
                                        ? "bg-emerald-500 text-black"
                                        : !reseller
                                        ? "bg-white text-black"
                                        : ""
                                    }`}
                                  >
                                    <svg
                                      viewBox="0 0 16 16"
                                      fill="none"
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    >
                                      <path
                                        d="M3.2 8.4L6.4 11.6L13 4.4"
                                        stroke="currentColor"
                                        strokeWidth="2.4"
                                        strokeLinecap="square"
                                        strokeLinejoin="miter"
                                      />
                                    </svg>
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px]" style={{ color: surfaceMuted }}>
                                {toPersianDigits(plan.devices)} کاربر همزمان • {plan.trafficLabel}
                              </p>
                            </div>

                            <div className="text-left shrink-0 tabular-nums">
                              {pricing.discount > 0 && (
                                <p className="text-[10px] line-through leading-none mb-0.5" style={{ color: surfaceMuted }}>
                                  {formatToman(pricing.baseTotal)}
                                </p>
                              )}
                              <p
                                className="text-[15px] font-extrabold leading-tight"
                                style={{ color: surfaceText }}
                              >
                                {formatToman(pricing.finalPrice)}{" "}
                                <span className="text-[11px] font-medium" style={{ color: surfaceMuted }}>
                                  تومان
                                </span>
                              </p>
                            </div>
                          </div>
                        </button>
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
                      name="referralCode"
                      autoComplete="off"
                      spellCheck={false}
                      dir="ltr"
                      aria-label="کد معرف"
                      value={referralCodeUsed}
                      onChange={(e) => setReferralCodeUsed(e.target.value)}
                      placeholder="کد معرف (مثلاً U4A123)…"
                      className="w-full rounded-2xl bg-[#0C0C0E] border border-white/15 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3 text-sm text-white text-center placeholder:text-[#A1A1AA]/50"
                    />
                  )}
                </>
              )}
            </motion.div>
          )}

          {step === 2 && selectedPlan && (
            <motion.div
              key="step-2"
              initial={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, transform: "translateX(-12px)" }
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 1, transform: "translateX(0px)" }
              }
              exit={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, transform: "translateX(12px)" }
              }
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-3"
            >
              <div
                style={cardRadiusStyle}
                className="liquid-glass-bar liquid-glass-rim px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate" style={{ color: surfaceText }}>
                    {selectedPlan.name} • {toPersianDigits(duration)} ماهه{" "}
                    <span className="font-bold tabular-nums" style={{ color: surfaceMuted }}>
                      ({formatToman(activePricing.finalPrice)} تومان)
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="liquid-glass-btn liquid-glass-rim shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold"
                  style={{ color: surfaceText }}
                >
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  <span>تغییر</span>
                </button>
              </div>

              <BankCard
                rawNumber={bankCard.rawNumber}
                bankName={bankCard.bankName}
                holderName={bankCard.holderName}
                onCopied={() => {
                  setCardCopied(true);
                  showToast("شماره کارت کپی شد ✓ • حالا عکس فیش را پایین بفرستید");
                }}
              />

              <ReceiptUploader
                value={receipt}
                onChange={setReceipt}
                highlightNext={cardCopied}
                accentStyle={tintedGlassStyle}
              />

              <div aria-live="polite">
                {submitError && (
                  <p className="rounded-2xl bg-red-600/15 border border-red-500/40 px-3.5 py-2.5 text-xs font-semibold text-red-200">
                    {submitError}
                  </p>
                )}
              </div>
            </motion.div>
          )}

          {step === 3 && activeOrder && (
            <motion.div
              key="step-3"
              initial={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, transform: "translateY(10px)" }
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 1, transform: "translateY(0px)" }
              }
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            >
              <LiveDeliveryScreen
                initialOrder={activeOrder}
                referralSettings={settings.referral}
                approvalEtaText={reseller?.approvalEtaText || settings.approvalEtaText}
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
        <div className="fixed bottom-0 inset-x-0 z-40 mx-auto max-w-[460px] px-4 pb-safe pt-1.5 pointer-events-none">
          <div
            style={cardRadiusStyle}
            className="liquid-glass-bottom-bar liquid-glass-rim pointer-events-auto p-2.5 flex items-center justify-between gap-3"
          >
            <div className="pr-2 tabular-nums">
              {step === 2 && receipt ? (
                <p className="text-[11px] font-bold text-emerald-400">
                  فیش آماده ارسال ✓
                </p>
              ) : (
                <p className="text-[11px] text-[#A1A1AA]">مبلغ نهایی</p>
              )}
              <p className="text-base font-extrabold text-white">
                {formatToman(activePricing.finalPrice)}{" "}
                <span className="text-[11px] font-medium text-[#A1A1AA]">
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
                    ? tintedGlassStyle
                    : undefined
                }
                className={`flex-1 max-w-[195px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-extrabold ${
                  orderType === "renewal" && !selectedRenewalSub
                    ? "liquid-glass-btn liquid-glass-rim text-[#A1A1AA] opacity-60 cursor-not-allowed"
                    : "liquid-glass-btn"
                }`}
              >
                <span>ادامه و پرداخت</span>
                <ArrowLeft className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!receipt || submitting}
                onClick={handleSubmitOrder}
                style={receipt && !submitting ? tintedGlassStyle : undefined}
                className={`flex-1 max-w-[195px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-extrabold transition-[transform,opacity] duration-200 ${
                  receipt && !submitting
                    ? "liquid-glass-btn"
                    : "liquid-glass-btn liquid-glass-rim text-[#A1A1AA] opacity-60 cursor-not-allowed"
                }`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>در حال ارسال…</span>
                  </>
                ) : (
                  <>
                    <span>ثبت و ارسال فیش</span>
                    <ArrowLeft className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Support Channels iOS Bottom Sheet */}
      <BottomSheet
        open={showSupportModal}
        onClose={() => setShowSupportModal(false)}
        title="پشتیبانی مستقیم"
        subtitle="برای پاسخ‌گویی سریع یکی از پیام‌رسان‌های زیر را انتخاب کنید"
      >
        <div className="space-y-2.5">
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
                alt=""
                width={20}
                height={20}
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
                alt=""
                width={20}
                height={20}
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
              <MessageCircle className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              <span>پشتیبانی آنلاین</span>
            </a>
          )}
        </div>
      </BottomSheet>

      {/* Customer Login iOS Bottom Sheet */}
      <BottomSheet
        open={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        title="ورود به حساب من"
        subtitle="شناسه ورود (مثلاً ali99 یا at_4821) و پین ۴ رقمی را وارد کنید"
      >
        <form onSubmit={handleCustomerLogin} className="space-y-3.5">
          <input
            type="text"
            name="handle"
            autoComplete="username"
            spellCheck={false}
            aria-label="شناسه ورود"
            dir="ltr"
            required
            value={loginPhone}
            onChange={(e) => setLoginPhone(e.target.value)}
            placeholder="شناسه حساب (مثلاً ali99)…"
            className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3 text-sm text-white text-center"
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
            value={loginPin}
            onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, ""))}
            placeholder="پین ۴ رقمی (پیش‌فرض: ۱۲۳۴)…"
            className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3 text-xs text-white text-center"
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
            {loggingIn ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              "ورود به حساب"
            )}
          </button>
        </form>
      </BottomSheet>

      {/* Free 24h Trial iOS Bottom Sheet */}
      <BottomSheet
        open={showTrialModal}
        onClose={() => setShowTrialModal(false)}
        title="تست رایگان ۲۴ ساعته (۱ گیگابایت)"
      >
        {!trialResult ? (
          <form onSubmit={handleRequestTrial} className="space-y-3.5">
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              بدون نیاز به شماره موبایل یا ثبت‌نام، همین الان با یک کلیک لینک تست ۲۴ ساعته اختصاصی خودتون رو دریافت کنید.
            </p>
            <div aria-live="polite">
              {trialError && (
                <p className="text-xs font-semibold text-red-400 text-center">{trialError}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={trialLoading}
              className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
            >
              {trialLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <span>دریافت فوری تست رایگان</span>
              )}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <div
              dir="ltr"
              className="rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-[11px] text-white/80 font-mono truncate select-all text-center"
            >
              {trialResult.subscriptionUrl}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(trialResult.subscriptionUrl);
                  setTrialCopied(true);
                  showToast("لینک تست کپی شد");
                }}
                className={`py-3 text-xs font-extrabold flex items-center justify-center gap-1.5 rounded-[18px] transition-[background-color,color,transform,box-shadow] duration-200 active:scale-[0.97] ${
                  trialCopied
                    ? "bg-emerald-500 text-black shadow-[0_0_20px_rgba(16,185,129,0.35)]"
                    : "liquid-glass-btn liquid-glass-rim text-white"
                }`}
              >
                {trialCopied ? (
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{trialCopied ? "کپی شد" : "کپی لینک تست"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTrialQr((prev) => !prev)}
                className="liquid-glass-btn liquid-glass-rim py-3 text-xs font-bold text-white flex items-center justify-center gap-1.5"
              >
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showTrialQr ? "بستن QR" : "نمایش QR"}</span>
              </button>
            </div>

            {showTrialQr && (
              <div className="flex flex-col items-center py-1">
                <div className="inline-block rounded-2xl bg-white p-3">
                  <QRCodeSVG
                    value={trialResult.subscriptionUrl}
                    size={140}
                    bgColor="#FFFFFF"
                    fgColor="#000000"
                  />
                </div>
              </div>
            )}

            <HappGuideCard />

            <button
              type="button"
              onClick={() => setShowTrialModal(false)}
              className="liquid-cta-primary w-full py-3.5 text-xs font-extrabold"
            >
              ارتقا به اشتراک ماهانه
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Secret 5-Tap Super Admin Password Sheet */}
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

      {/* Secret 3-Tap Reseller Login Sheet */}
      <BottomSheet
        open={showResellerLoginModal}
        onClose={() => setShowResellerLoginModal(false)}
        title={`ورود به مدیریت ${brandName}`}
      >
        <form onSubmit={handleResellerUnlock} className="space-y-3.5">
          <input
            type="text"
            name="resellerUsername"
            autoComplete="username"
            spellCheck={false}
            aria-label="نام کاربری نماینده"
            dir="ltr"
            required
            value={resellerUserInput}
            onChange={(e) => setResellerUserInput(e.target.value)}
            placeholder="نام کاربری نماینده…"
            className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3 text-sm text-white text-center"
          />
          <input
            type="password"
            name="resellerPassword"
            autoComplete="current-password"
            spellCheck={false}
            aria-label="رمز عبور نماینده"
            dir="ltr"
            required
            value={resellerPassInput}
            onChange={(e) => setResellerPassInput(e.target.value)}
            placeholder="رمز عبور…"
            className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3 text-sm text-white text-center tracking-widest placeholder:tracking-normal"
          />
          <div aria-live="polite">
            {resellerAuthError && (
              <p className="text-xs text-red-400 text-center font-semibold">
                {resellerAuthError}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={resellerChecking}
            className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center"
          >
            {resellerChecking ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              "ورود به پنل نماینده"
            )}
          </button>
        </form>
      </BottomSheet>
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
    <BottomSheet open={true} onClose={onClose} title="ورود به پنل مدیریت">
      <form onSubmit={onSubmit} className="space-y-3.5">
        <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
          <Lock className="h-3.5 w-3.5 text-white" aria-hidden="true" />
          <span>رمز مدیریت را وارد کنید</span>
        </div>

        <input
          type="password"
          name="adminPassword"
          autoComplete="current-password"
          spellCheck={false}
          aria-label="رمز عبور مدیریت"
          dir="ltr"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          placeholder="رمز عبور مدیریت…"
          className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3 text-sm text-white text-center tracking-widest placeholder:tracking-normal placeholder:text-[#A1A1AA]/50"
        />

        <div aria-live="polite">
          {error && (
            <p className="text-xs text-red-400 text-center font-semibold">
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <span>ورود</span>
          )}
        </button>
      </form>
    </BottomSheet>
  );
}
