"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import Link from "next/link";
import {
  Check,
  Loader2,
  Maximize2,
  RefreshCw,
  ArrowRight,
  XCircle,
  Sparkles,
  Clock,
  Lock,
  Plus,
  Trash2,
  Save,
  Send,
  Sliders,
  ShoppingBag,
  Layers,
} from "lucide-react";
import type { VpnOrder } from "@/lib/orders-store";
import type { PublicAppSettings, ManagedPlan, PlanCardEffect } from "@/lib/settings-store";
import { ACCENT_THEMES, type AccentTheme } from "@/lib/plans";
import {
  DEFAULT_THEME_CONFIG,
  SURFACE_MODES,
  CARD_EFFECT_OPTIONS,
  PLAN_BADGE_PRESETS,
  type ResellerThemeConfig,
  type SurfaceMode,
} from "@/lib/themes";
import {
  formatRelativeTimeFa,
  formatToman,
  toPersianDigits,
} from "@/lib/format";
import { ReceiptLightbox } from "./ReceiptLightbox";
import { Toast } from "./Toast";
import { BottomSheet } from "./BottomSheet";
import {
  SegmentedControl,
  IosSwitchRow,
  ConfirmSheet,
} from "./AppleUiPrimitives";

type MainTab = "orders" | "plans" | "settings";
type FilterTab = "pending" | "approved" | "all";
type ActionPhase = "idle" | "loading" | "success" | "rejected";

function AdminSkeletonCard() {
  return (
    <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3.5">
      <div className="h-52 w-full rounded-2xl skeleton-shimmer" />
      <div className="flex items-center justify-between">
        <div className="h-5 w-32 rounded-lg skeleton-shimmer" />
        <div className="h-5 w-20 rounded-full skeleton-shimmer" />
      </div>
      <div className="h-12 w-full rounded-full skeleton-shimmer" />
    </div>
  );
}

export function AdminOrdersClient() {
  const shouldReduceMotion = useReducedMotion();
  const [adminPassword, setAdminPassword] = useState<string | null>(null);
  const [pwInput, setPwInput] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwChecking, setPwChecking] = useState(false);

  const [mainTab, setMainTab] = useState<MainTab>("orders");
  const [orders, setOrders] = useState<VpnOrder[]>([]);
  const [settings, setSettings] = useState<PublicAppSettings | null>(null);
  const [newAdminPass, setNewAdminPass] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);

  const [filter, setFilter] = useState<FilterTab>("pending");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [actionState, setActionState] = useState<Record<string, ActionPhase>>({});
  const [rejectReasonMap, setRejectReasonMap] = useState<Record<string, string>>({});
  const [showRejectFor, setShowRejectFor] = useState<string | null>(null);
  const [confirmDeletePlanIdx, setConfirmDeletePlanIdx] = useState<number | null>(null);
  const [showResetHistoryConfirm, setShowResetHistoryConfirm] = useState(false);
  const [resettingHistory, setResettingHistory] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const handleResetHistory = async () => {
    if (!adminPassword || resettingHistory) return;
    setResettingHistory(true);
    try {
      const res = await fetch("/api/orders", {
        method: "DELETE",
        headers: { "x-admin-password": adminPassword },
      });
      if (!res.ok) {
        showToast("خطا در پاک‌سازی تاریخچه سفارش‌ها");
        return;
      }
      setOrders([]);
      setShowResetHistoryConfirm(false);
      showToast("تاریخچه سفارش‌ها با موفقیت پاک شد");
    } finally {
      setResettingHistory(false);
    }
  };

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem("anotherthing_admin_pw");
    if (saved) {
      setAdminPassword(saved);
    }
  }, []);

  const fetchAll = useCallback(async (silent = false, includeSettings = true) => {
    if (!adminPassword) return;
    if (!silent) setLoading(true);
    try {
      const ordPromise = fetch("/api/orders", {
        cache: "no-store",
        headers: { "x-admin-password": adminPassword },
      });
      const setPromise = includeSettings
        ? fetch("/api/settings", { cache: "no-store" })
        : Promise.resolve(null);

      const [ordRes, setRes] = await Promise.all([ordPromise, setPromise]);
      if (ordRes.ok) {
        const d = (await ordRes.json()) as { orders?: VpnOrder[] };
        if (d.orders) setOrders(d.orders);
      }
      if (setRes && setRes.ok) {
        const s = (await setRes.json()) as { settings?: PublicAppSettings };
        if (s.settings) setSettings(s.settings);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [adminPassword]);

  useEffect(() => {
    if (!adminPassword) return;
    fetchAll(false, true);
  }, [adminPassword, fetchAll]);

  useEffect(() => {
    if (!adminPassword || mainTab !== "orders") return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchAll(true, false);
    }, 6000);
    return () => clearInterval(interval);
  }, [adminPassword, mainTab, fetchAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwInput.trim() || pwChecking) return;
    setPwChecking(true);
    setPwError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: pwInput.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setPwError(data.error || "رمز عبور اشتباه است");
        return;
      }
      sessionStorage.setItem("anotherthing_admin_pw", pwInput.trim());
      setAdminPassword(pwInput.trim());
    } catch {
      setPwError("خطا در ارتباط با سرور");
    } finally {
      setPwChecking(false);
    }
  };

  const handleOrderAction = async (
    id: string,
    action: "approve" | "reject",
    reason?: string
  ) => {
    setActionState((prev) => ({ ...prev, [id]: "loading" }));
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(adminPassword ? { "x-admin-password": adminPassword } : {}),
        },
        body: JSON.stringify({ action, rejectionReason: reason }),
      });
      const data = (await res.json()) as { order?: VpnOrder };
      if (!res.ok || !data.order) {
        setActionState((prev) => ({ ...prev, [id]: "idle" }));
        showToast("خطا در بروزرسانی سفارش");
        return;
      }

      setActionState((prev) => ({
        ...prev,
        [id]: action === "approve" ? "success" : "rejected",
      }));
      setShowRejectFor(null);
      showToast(
        action === "approve"
          ? "اشتراک ساخته و برای کاربر فعال شد ✓"
          : "سفارش رد شد"
      );

      setTimeout(() => {
        setOrders((prev) => prev.map((o) => (o.id === id ? data.order! : o)));
        setActionState((prev) => ({ ...prev, [id]: "idle" }));
      }, 600);
    } catch {
      setActionState((prev) => ({ ...prev, [id]: "idle" }));
      showToast("خطای ارتباط با سرور");
    }
  };

  const handleSaveSettings = async () => {
    if (!settings || !adminPassword || savingSettings) return;
    setSavingSettings(true);
    try {
      const payload: Record<string, unknown> = { ...settings };
      if (newAdminPass.trim().length >= 4) {
        payload.adminPassword = newAdminPass.trim();
      }
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": adminPassword,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        settings?: PublicAppSettings;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        showToast(data.error || "خطا در ذخیره تنظیمات");
        return;
      }
      setSettings(data.settings);
      if (newAdminPass.trim().length >= 4) {
        sessionStorage.setItem("anotherthing_admin_pw", newAdminPass.trim());
        setAdminPassword(newAdminPass.trim());
        setNewAdminPass("");
      }
      showToast("تمام تغییرات ذخیره و روی سایت اعمال شد ✓");
    } catch {
      showToast("خطای ارتباط با سرور");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestTelegram = async () => {
    if (!adminPassword || testingTelegram) return;
    setTestingTelegram(true);
    try {
      const res = await fetch("/api/admin/test-telegram", {
        method: "POST",
        headers: { "x-admin-password": adminPassword },
      });
      if (res.ok) {
        showToast("پیام تست به تلگرامت ارسال شد ✓");
      } else {
        showToast("خطا در ارسال پیام تلگرام");
      }
    } finally {
      setTestingTelegram(false);
    }
  };

  const updatePlan = (idx: number, patch: Partial<ManagedPlan>) => {
    if (!settings) return;
    const nextPlans = settings.plans.map((p, i) =>
      i === idx ? { ...p, ...patch } : p
    );
    setSettings({ ...settings, plans: nextPlans });
  };

  const addNewPlan = () => {
    if (!settings) return;
    const newPlan: ManagedPlan = {
      id: `plan_${Date.now().toString(36)}`,
      name: "بسته جدید",
      trafficLabel: "۵۰ گیگابایت",
      subtitle: "توضیح کوتاه برای کاربر",
      devices: 2,
      monthlyPrice: 200000,
      popular: false,
      enabled: true,
      dataLimitGB: 50,
      features: ["تحویل آنی"],
    };
    setSettings({ ...settings, plans: [...settings.plans, newPlan] });
  };

  const deletePlan = (idx: number) => {
    if (!settings || settings.plans.length <= 1) {
      showToast("حداقل یک پلن باید فعال بماند");
      return;
    }
    setSettings({
      ...settings,
      plans: settings.plans.filter((_, i) => i !== idx),
    });
  };

  // Password Gate
  if (!adminPassword) {
    return (
      <>
        <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
          <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between">
            <Link
              href="/"
              aria-label="بازگشت به فروشگاه"
              className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>فروشگاه</span>
            </Link>
            <span className="text-xs font-extrabold text-[#A1A1AA] px-2">
              مدیریت
            </span>
          </div>
        </header>

        <div className="flex-1 flex items-center justify-center px-5 pb-16">
          <form
            onSubmit={handleLogin}
            className="liquid-glass-bar liquid-glass-rim w-full max-w-[360px] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-white" aria-hidden="true" />
              <h1 className="text-base font-extrabold text-white">
                ورود به پنل مدیریت
              </h1>
            </div>

            <input
              type="password"
              name="adminPassword"
              autoComplete="current-password"
              spellCheck={false}
              aria-label="رمز عبور مدیریت"
              dir="ltr"
              value={pwInput}
              onChange={(e) => setPwInput(e.target.value)}
              placeholder="رمز عبور…"
              className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 px-4 py-3 text-sm text-white text-center tracking-widest placeholder:tracking-normal"
            />

            <div aria-live="polite">
              {pwError && (
                <p className="text-xs text-red-400 text-center font-semibold">
                  {pwError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={pwChecking}
              className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center"
            >
              {pwChecking ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                "ورود"
              )}
            </button>
          </form>
        </div>
      </>
    );
  }

  const pendingCount = orders.filter((o) => o.status === "pending").length;
  const approvedOrders = orders.filter((o) => o.status === "approved");
  const totalRevenue = approvedOrders.reduce((sum, o) => sum + o.amountToman, 0);
  const filteredOrders = orders.filter((o) =>
    filter === "all" ? true : o.status === filter
  );
  const rejectTargetOrder = showRejectFor
    ? orders.find((o) => o.id === showRejectFor) ?? null
    : null;

  return (
    <>
      <Toast message={toastMsg} />
      <ReceiptLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />

      {/* Floating Island Header */}
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/"
              className="liquid-glass-btn liquid-glass-rim h-8 w-8 shrink-0 flex items-center justify-center text-white"
              aria-label="بازگشت به فروشگاه"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <span className="text-sm font-extrabold text-white truncate">
              پنل مدیریت
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/admin/resellers"
              className="liquid-glass-btn liquid-glass-rim px-2.5 py-1.5 text-xs font-bold text-white"
            >
              نمایندگان
            </Link>
            <button
              type="button"
              onClick={() => fetchAll(false)}
              aria-label="بروزرسانی اطلاعات"
              className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>بروزرسانی</span>
            </button>
          </div>
        </div>
      </header>

      {/* Calm iOS Grouped Analytics Summary */}
      <div className="px-4 pt-4">
        <div className="liquid-glass-bar liquid-glass-rim grid grid-cols-3 divide-x divide-x-reverse divide-white/[0.08] py-3.5">
          <div className="text-center px-2">
            <p className="text-[11px] text-[#A1A1AA]">در انتظار</p>
            <p className="text-base font-extrabold text-white tabular-nums mt-0.5">
              {toPersianDigits(pendingCount)}
            </p>
          </div>
          <div className="text-center px-2">
            <p className="text-[11px] text-[#A1A1AA]">تایید شده</p>
            <p className="text-base font-extrabold text-white tabular-nums mt-0.5">
              {toPersianDigits(approvedOrders.length)}
            </p>
          </div>
          <div className="text-center px-2">
            <p className="text-[11px] text-[#A1A1AA]">فروش کل</p>
            <p className="text-xs font-extrabold text-white tabular-nums mt-1 truncate">
              {formatToman(totalRevenue)}
            </p>
          </div>
        </div>
      </div>

      {/* Main 3-Tab Segmented Control */}
      <div className="px-4 pt-3 pb-2">
        <SegmentedControl
          layoutId="admin-main-tab"
          ariaLabel="بخش‌های پنل مدیریت"
          value={mainTab}
          onChange={setMainTab}
          options={[
            {
              id: "orders",
              label: "سفارش‌ها",
              badge: pendingCount > 0 ? toPersianDigits(pendingCount) : undefined,
              icon: <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />,
            },
            {
              id: "plans",
              label: "پلن‌ها",
              icon: <Layers className="h-3.5 w-3.5" aria-hidden="true" />,
            },
            {
              id: "settings",
              label: "تنظیمات",
              icon: <Sliders className="h-3.5 w-3.5" aria-hidden="true" />,
            },
          ]}
        />
      </div>

      {/* Main Body */}
      <main className="flex-1 px-4 pt-2 pb-32 space-y-4">
        {mainTab === "orders" && (
          <>
            {/* Order Status Segmented Filter + Super Admin History Reset */}
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <SegmentedControl
                  layoutId="admin-order-filter"
                  ariaLabel="فیلتر وضعیت سفارش"
                  value={filter}
                  onChange={setFilter}
                  activeBg="rgba(255,255,255,0.16)"
                  activeText="#FFFFFF"
                  options={[
                    {
                      id: "pending",
                      label: `در انتظار (${toPersianDigits(pendingCount)})`,
                    },
                    {
                      id: "approved",
                      label: `تایید شده (${toPersianDigits(approvedOrders.length)})`,
                    },
                    {
                      id: "all",
                      label: `همه (${toPersianDigits(orders.length)})`,
                    },
                  ]}
                />
              </div>
              {orders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowResetHistoryConfirm(true)}
                  aria-label="ریست تاریخچه سفارش‌ها"
                  title="ریست تاریخچه سفارش‌ها"
                  className="liquid-glass-btn liquid-glass-rim !bg-red-600/15 border border-red-500/35 text-red-300 h-10 px-3 shrink-0 inline-flex items-center gap-1.5 text-[11px] font-bold hover:!bg-red-600/25"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">ریست تاریخچه</span>
                </button>
              )}
            </div>

            {loading ? (
              <>
                <AdminSkeletonCard />
                <AdminSkeletonCard />
              </>
            ) : filteredOrders.length === 0 ? (
              <div className="liquid-glass-bar liquid-glass-rim p-8 text-center space-y-2">
                <Sparkles className="mx-auto h-7 w-7 text-white" aria-hidden="true" />
                <p className="text-sm font-bold text-white">
                  سفارشی در این بخش نیست
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {filteredOrders.map((order) => {
                  const phase = actionState[order.id] ?? "idle";
                  const isPending = order.status === "pending";

                  return (
                    <motion.article
                      key={order.id}
                      layout
                      initial={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, transform: "translateY(8px)" }
                      }
                      animate={
                        shouldReduceMotion
                          ? { opacity: 1 }
                          : { opacity: 1, transform: "translateY(0px)" }
                      }
                      exit={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, transform: "scale(0.96)" }
                      }
                      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                      className="liquid-glass-bar liquid-glass-rim p-4 space-y-3.5"
                    >
                      {/* Uncropped Receipt Preview */}
                      <button
                        type="button"
                        onClick={() => setLightboxSrc(order.receiptDataUrl)}
                        aria-label={`بزرگنمایی تصویر فیش ${order.orderCode}`}
                        className="relative w-full h-64 overflow-hidden rounded-2xl bg-black border border-white/10 block p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={order.receiptDataUrl}
                          alt={`فیش ${order.orderCode}`}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                        <span className="liquid-glass-btn liquid-glass-rim !bg-black/80 backdrop-blur-md absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg">
                          <Maximize2 className="h-3 w-3" aria-hidden="true" />
                          <span>بزرگنمایی</span>
                        </span>
                        <span className="liquid-glass-btn liquid-glass-rim !bg-black/80 backdrop-blur-md absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium text-[#A1A1AA] tabular-nums shadow-lg">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {formatRelativeTimeFa(order.createdAt)}
                        </span>
                      </button>

                      {/* Order Info */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-lg font-extrabold text-white tabular-nums">
                              {formatToman(order.amountToman)} تومان
                            </span>
                            <span className="rounded-full bg-white/12 border border-white/20 text-white px-2.5 py-0.5 text-[10px] font-extrabold">
                              {order.orderType === "renewal" ? "تمدید" : "جدید"}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#A1A1AA] tabular-nums flex items-center gap-1.5 flex-wrap">
                            <span>
                              {order.planName} ({order.trafficLabel}) •{" "}
                              {toPersianDigits(order.durationMonths)} ماهه
                            </span>
                            {(order.customerPhone || order.customerContact) && (
                              <span dir="ltr">
                                • {order.customerPhone || order.customerContact}
                              </span>
                            )}
                          </p>
                          {order.existingSubCode && (
                            <p className="text-[11px] text-white/80">
                              کد اشتراک قبلی:{" "}
                              <span dir="ltr">{order.existingSubCode}</span>
                            </p>
                          )}
                        </div>

                        <span
                          dir="ltr"
                          className="rounded-full bg-white/10 border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white tabular-nums shrink-0"
                        >
                          {toPersianDigits(order.orderCode)}
                        </span>
                      </div>

                      {isPending ? (
                        <div className="space-y-2">
                          <button
                            type="button"
                            disabled={phase !== "idle"}
                            onClick={() => handleOrderAction(order.id, "approve")}
                            className="w-full rounded-[18px] bg-emerald-500 text-black shadow-[0_8px_24px_rgba(16,185,129,0.28)] flex items-center justify-center gap-2 py-3.5 px-4 text-sm font-extrabold active:scale-[0.97] transition-[transform,opacity,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                          >
                            {phase === "loading" ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                <span>در حال ساخت اشتراک…</span>
                              </>
                            ) : phase === "success" ? (
                              <>
                                <Check className="h-5 w-5 stroke-[3]" aria-hidden="true" />
                                <span>تایید شد</span>
                              </>
                            ) : (
                              <>
                                <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                                <span>تایید و ساخت آنی اشتراک</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={phase !== "idle"}
                            onClick={() => setShowRejectFor(order.id)}
                            className="w-full rounded-[18px] bg-red-600/15 border border-red-500/40 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-red-300 active:scale-[0.97] transition-[transform,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>رد سفارش</span>
                          </button>
                        </div>
                      ) : (
                        <div
                          className={`rounded-2xl border px-3.5 py-2.5 text-xs font-bold flex items-center justify-between ${
                            order.status === "approved"
                              ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                              : "bg-red-600/15 border-red-500/40 text-red-300"
                          }`}
                        >
                          <span>
                            {order.status === "approved"
                              ? "تایید شده"
                              : "رد شده"}
                          </span>
                          {order.subscriptionUrl && (
                            <Link
                              href={`/sub/${order.id}`}
                              className="underline text-[11px] text-white"
                            >
                              مشاهده اشتراک
                            </Link>
                          )}
                        </div>
                      )}
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            )}
          </>
        )}

        {/* TAB 2: PLANS & PRICING EDITOR */}
        {mainTab === "plans" && settings && (
          <div className="space-y-4">
            {/* Global Percentage Discount Editor */}
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-white">
                    تخفیف کلی درصدی (روی همه قیمت‌ها)
                  </h2>
                  <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                    درصد تخفیف به صورت خودکار روی قیمت تمام پلن‌ها اعمال می‌شود.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 text-[11px] font-extrabold text-emerald-300 tabular-nums">
                  {toPersianDigits(settings.globalDiscountPercent ?? 0)}٪
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[0, 10, 20, 30, 50].map((pct) => {
                  const active = (settings.globalDiscountPercent ?? 0) === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        setSettings({ ...settings, globalDiscountPercent: pct })
                      }
                      className={`px-3 py-1.5 text-[11px] font-bold tabular-nums transition active:scale-[0.97] ${
                        active
                          ? "liquid-cta-primary text-white"
                          : "liquid-glass-btn liquid-glass-rim text-white/80 hover:text-white"
                      }`}
                    >
                      {pct === 0 ? "بدون تخفیف (۰٪)" : `${toPersianDigits(pct)}٪`}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="global-discount-percent"
                    className="text-[11px] text-[#A1A1AA] block"
                  >
                    درصد تخفیف (۰ تا ۹۵)
                  </label>
                  <input
                    id="global-discount-percent"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={95}
                    dir="ltr"
                    value={settings.globalDiscountPercent ?? 0}
                    onChange={(e) => {
                      const val = Math.min(
                        95,
                        Math.max(0, Math.round(Number(e.target.value) || 0))
                      );
                      setSettings({ ...settings, globalDiscountPercent: val });
                    }}
                    className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2 text-xs text-white tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="global-discount-label"
                    className="text-[11px] text-[#A1A1AA] block"
                  >
                    عنوان تخفیف
                  </label>
                  <input
                    id="global-discount-label"
                    type="text"
                    dir="ltr"
                    value={settings.globalDiscountLabel ?? "LAUNCH"}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        globalDiscountLabel: e.target.value,
                      })
                    }
                    placeholder="LAUNCH"
                    className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            {/* Durations Editor */}
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                تخفیف کل هر دوره (تومان)
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {settings.durations.map((dur, idx) => {
                  const totalDisc =
                    typeof dur.discountTotal === "number"
                      ? dur.discountTotal
                      : (dur.discountPerMonth ?? 0) * dur.months;
                  return (
                    <div key={dur.months} className="space-y-1">
                      <label
                        htmlFor={`dur-disc-${dur.months}`}
                        className="text-[11px] text-[#A1A1AA] block"
                      >
                        {dur.label}
                      </label>
                      <input
                        id={`dur-disc-${dur.months}`}
                        name={`durDisc${dur.months}`}
                        type="number"
                        inputMode="numeric"
                        dir="ltr"
                        value={totalDisc}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          const next = settings.durations.map((d, i) =>
                            i === idx
                              ? { ...d, discountTotal: val, discountPerMonth: 0 }
                              : d
                          );
                          setSettings({ ...settings, durations: next });
                        }}
                        className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-2.5 py-2 text-xs text-white tabular-nums"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Plans List Editor */}
            {settings.plans.map((plan, idx) => (
              <div
                key={plan.id}
                className="liquid-glass-bar liquid-glass-rim p-4 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-white truncate">
                    {plan.name || "پلن"}
                  </span>
                  <button
                    type="button"
                    aria-label={`حذف پلن ${plan.name}`}
                    onClick={() => setConfirmDeletePlanIdx(idx)}
                    className="liquid-glass-btn liquid-glass-rim !bg-red-600/15 border border-red-500/35 text-red-300 h-8 w-8 shrink-0 flex items-center justify-center hover:!bg-red-600/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="divide-y divide-white/[0.08] rounded-2xl bg-white/[0.03] px-3.5">
                  <IosSwitchRow
                    label="نمایش در فروشگاه"
                    checked={plan.enabled}
                    onChange={(next) => updatePlan(idx, { enabled: next })}
                  />
                  <IosSwitchRow
                    label="تگ ویژه پلن (محبوب‌ترین / به‌صرفه‌ترین)"
                    checked={Boolean(plan.popular)}
                    onChange={(next) =>
                      updatePlan(idx, {
                        popular: next,
                        badgeText: plan.badgeText || "محبوب‌ترین",
                      })
                    }
                  />
                  {plan.popular && (
                    <div className="py-2.5 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          aria-label={`تگ اول ${plan.name}`}
                          value={plan.badgeText ?? "محبوب‌ترین"}
                          onChange={(e) =>
                            updatePlan(idx, { badgeText: e.target.value })
                          }
                          placeholder="تگ اول (مثلاً به‌صرفه‌ترین)…"
                          className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-2.5 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          aria-label={`تگ دوم ${plan.name}`}
                          value={plan.secondaryBadgeText ?? ""}
                          onChange={(e) =>
                            updatePlan(idx, { secondaryBadgeText: e.target.value })
                          }
                          placeholder="تگ دوم (اختیاری، مثلاً پرفروش‌ترین)…"
                          className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-2.5 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PLAN_BADGE_PRESETS.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              if (!plan.badgeText || plan.badgeText === tag) {
                                updatePlan(idx, { badgeText: tag });
                              } else {
                                updatePlan(idx, { secondaryBadgeText: tag });
                              }
                            }}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                              plan.badgeText === tag || plan.secondaryBadgeText === tag
                                ? "border-amber-400/60 bg-amber-500/20 text-amber-300"
                                : "border-white/10 text-[#A1A1AA]"
                            }`}
                          >
                            {tag}
                          </button>
                        ))}
                        {plan.secondaryBadgeText && (
                          <button
                            type="button"
                            onClick={() => updatePlan(idx, { secondaryBadgeText: "" })}
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-bold border border-red-500/30 text-red-300"
                          >
                            حذف تگ دوم
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Card Effect Selector */}
                  <div className="py-2.5 space-y-1.5">
                    <span className="text-[11px] text-[#A1A1AA] block">
                      افکت و رنگ کارت پلن
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {CARD_EFFECT_OPTIONS.map((eff) => {
                        const active = (plan.cardEffect ?? "auto") === eff.id;
                        return (
                          <button
                            key={eff.id}
                            type="button"
                            onClick={() =>
                              updatePlan(idx, { cardEffect: eff.id as PlanCardEffect })
                            }
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold border inline-flex items-center gap-1.5 ${
                              active
                                ? "border-white bg-white/15 text-white"
                                : "border-white/10 text-[#A1A1AA]"
                            }`}
                          >
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: eff.dot }}
                            />
                            <span>{eff.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor={`plan-name-${plan.id}`}
                      className="text-[11px] text-[#A1A1AA] block"
                    >
                      نام پلن
                    </label>
                    <input
                      id={`plan-name-${plan.id}`}
                      type="text"
                      value={plan.name}
                      onChange={(e) => updatePlan(idx, { name: e.target.value })}
                      className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`plan-traffic-${plan.id}`}
                      className="text-[11px] text-[#A1A1AA] block"
                    >
                      عنوان حجم
                    </label>
                    <input
                      id={`plan-traffic-${plan.id}`}
                      type="text"
                      value={plan.trafficLabel}
                      onChange={(e) =>
                        updatePlan(idx, { trafficLabel: e.target.value })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`plan-price-${plan.id}`}
                      className="text-[11px] text-[#A1A1AA] block"
                    >
                      قیمت ماهانه (تومان)
                    </label>
                    <input
                      id={`plan-price-${plan.id}`}
                      type="number"
                      inputMode="numeric"
                      dir="ltr"
                      value={plan.monthlyPrice}
                      onChange={(e) =>
                        updatePlan(idx, {
                          monthlyPrice: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2 text-xs text-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`plan-gb-${plan.id}`}
                      className="text-[11px] text-[#A1A1AA] block"
                    >
                      حجم پنل (GB، ۰=نامحدود)
                    </label>
                    <input
                      id={`plan-gb-${plan.id}`}
                      type="number"
                      inputMode="numeric"
                      dir="ltr"
                      value={plan.dataLimitGB}
                      onChange={(e) =>
                        updatePlan(idx, {
                          dataLimitGB: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2 text-xs text-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`plan-dev-${plan.id}`}
                      className="text-[11px] text-[#A1A1AA] block"
                    >
                      تعداد دستگاه
                    </label>
                    <input
                      id={`plan-dev-${plan.id}`}
                      type="number"
                      inputMode="numeric"
                      dir="ltr"
                      value={plan.devices}
                      onChange={(e) =>
                        updatePlan(idx, { devices: Number(e.target.value) || 1 })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2 text-xs text-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`plan-sub-${plan.id}`}
                      className="text-[11px] text-[#A1A1AA] block"
                    >
                      توضیح کوتاه
                    </label>
                    <input
                      id={`plan-sub-${plan.id}`}
                      type="text"
                      value={plan.subtitle}
                      onChange={(e) =>
                        updatePlan(idx, { subtitle: e.target.value })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addNewPlan}
              className="liquid-glass-btn liquid-glass-rim w-full py-3.5 text-xs font-extrabold text-white flex items-center justify-center gap-2"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>افزودن پلن جدید</span>
            </button>
          </div>
        )}

        {/* TAB 3: SETTINGS & INTEGRATIONS */}
        {mainTab === "settings" && settings && (
          <div className="space-y-4">
            {/* Bank Card Settings */}
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                اطلاعات کارت بانکی
              </h2>
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="admin-card-number"
                    className="text-[11px] text-[#A1A1AA] block"
                  >
                    شماره کارت ۱۶ رقمی
                  </label>
                  <input
                    id="admin-card-number"
                    type="text"
                    inputMode="numeric"
                    spellCheck={false}
                    dir="ltr"
                    value={settings.bankCard.rawNumber}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        bankCard: {
                          ...settings.bankCard,
                          rawNumber: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="admin-bank-name"
                      className="text-[11px] text-[#A1A1AA] block"
                    >
                      نام بانک
                    </label>
                    <input
                      id="admin-bank-name"
                      type="text"
                      value={settings.bankCard.bankName}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bankCard: {
                            ...settings.bankCard,
                            bankName: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="admin-card-holder"
                      className="text-[11px] text-[#A1A1AA] block"
                    >
                      نام صاحب کارت
                    </label>
                    <input
                      id="admin-card-holder"
                      type="text"
                      value={settings.bankCard.holderName}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bankCard: {
                            ...settings.bankCard,
                            holderName: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Pasarguard & Telegram Controls */}
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                اتصال پنل و ربات تلگرام
              </h2>
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="admin-pg-url"
                    className="text-[11px] text-[#A1A1AA] block"
                  >
                    آدرس پنل (اختیاری)
                  </label>
                  <input
                    id="admin-pg-url"
                    type="url"
                    spellCheck={false}
                    dir="ltr"
                    placeholder="https://panel.yourdomain.com…"
                    value={settings.integrations.pasarguardBaseUrl}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        integrations: {
                          ...settings.integrations,
                          pasarguardBaseUrl: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={testingTelegram}
                  onClick={handleTestTelegram}
                  className="liquid-glass-btn liquid-glass-rim w-full py-2.5 text-xs font-bold text-white flex items-center justify-center gap-2"
                >
                  {testingTelegram ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>ارسال پیام تست به تلگرام</span>
                </button>
              </div>
            </div>

            {/* Brand, Maintenance, Trial & Password */}
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                تنظیمات سایت و امنیت
              </h2>

              <div className="divide-y divide-white/[0.08] rounded-2xl bg-white/[0.03] px-3.5">
                <IosSwitchRow
                  label="تست رایگان ۲۴ ساعته"
                  description="نمایش دکمه تست رایگان در صفحه اول"
                  checked={settings.trialEnabled !== false}
                  onChange={(next) =>
                    setSettings({ ...settings, trialEnabled: next })
                  }
                />
                <IosSwitchRow
                  label="حالت تعمیرات سایت"
                  description="بستن موقت سفارش‌گیری در فروشگاه"
                  checked={settings.maintenanceMode}
                  onChange={(next) =>
                    setSettings({ ...settings, maintenanceMode: next })
                  }
                />
              </div>

              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="admin-brand-name"
                    className="text-[11px] text-[#A1A1AA] block"
                  >
                    نام سرویس
                  </label>
                  <input
                    id="admin-brand-name"
                    type="text"
                    spellCheck={false}
                    dir="ltr"
                    value={settings.brandName}
                    onChange={(e) =>
                      setSettings({ ...settings, brandName: e.target.value })
                    }
                    className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
                  />
                </div>

                {settings.maintenanceMode && (
                  <div className="space-y-1">
                    <label
                      htmlFor="admin-maint-msg"
                      className="text-[11px] text-[#A1A1AA] block"
                    >
                      پیام حالت تعمیرات
                    </label>
                    <input
                      id="admin-maint-msg"
                      type="text"
                      value={settings.maintenanceMessage}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          maintenanceMessage: e.target.value,
                        })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label
                    htmlFor="admin-eta-text"
                    className="text-[11px] text-[#A1A1AA] block"
                  >
                    زمان تقریبی تایید فیش (نمایش به مشتری)
                  </label>
                  <input
                    id="admin-eta-text"
                    type="text"
                    value={settings.approvalEtaText ?? "زیر ۲ دقیقه"}
                    onChange={(e) =>
                      setSettings({ ...settings, approvalEtaText: e.target.value })
                    }
                    placeholder="مثلاً زیر ۲ دقیقه…"
                    className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2 text-xs text-white"
                  />
                </div>

                {/* Full Storefront Theme Customization for Super Admin */}
                {(() => {
                  const cfg: ResellerThemeConfig =
                    settings.themeConfig ?? DEFAULT_THEME_CONFIG;
                  const patchTheme = (patch: Partial<ResellerThemeConfig>) =>
                    setSettings({
                      ...settings,
                      themeConfig: { ...cfg, ...patch },
                    });
                  return (
                    <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                      <p className="text-xs font-extrabold text-white">
                        شخصی‌سازی کامل ظاهر فروشگاه اصلی
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(Object.keys(SURFACE_MODES) as SurfaceMode[]).map((sm) => {
                          const s = SURFACE_MODES[sm];
                          const active = cfg.surfaceMode === sm;
                          return (
                            <button
                              key={sm}
                              type="button"
                              onClick={() => patchTheme({ surfaceMode: sm })}
                              className={`rounded-xl py-2 px-2.5 text-[11px] font-bold border flex items-center gap-2 ${
                                active
                                  ? "border-white bg-white/15 text-white"
                                  : "border-white/10 text-[#A1A1AA]"
                              }`}
                            >
                              <span
                                className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0"
                                style={{ backgroundColor: s.bg }}
                              />
                              <span>{s.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(Object.keys(ACCENT_THEMES) as AccentTheme[]).map((k) => {
                          const th = ACCENT_THEMES[k];
                          const active =
                            !cfg.customAccentHex && cfg.accentTheme === k;
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() =>
                                patchTheme({ accentTheme: k, customAccentHex: "" })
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
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#A1A1AA]">
                          رنگ دلخواه دکمه‌ها:
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label="رنگ دلخواه دکمه‌ها"
                            value={cfg.customAccentHex || "#10B981"}
                            onChange={(e) =>
                              patchTheme({ customAccentHex: e.target.value })
                            }
                            className="h-6 w-8 rounded bg-transparent cursor-pointer border-0 p-0"
                          />
                          {cfg.customAccentHex && (
                            <button
                              type="button"
                              onClick={() => patchTheme({ customAccentHex: "" })}
                              className="text-[10px] text-[#A1A1AA] underline"
                            >
                              ریست
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <span className="text-[11px] text-[#A1A1AA] block">سبک گوشه‌ها</span>
                          <div className="grid grid-cols-2 gap-1">
                            {(
                              [
                                { id: "squircle", label: "iOS 26" },
                                { id: "soft", label: "کلاسیک" },
                              ] as const
                            ).map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => patchTheme({ cornerStyle: c.id })}
                                className={`rounded-xl py-1.5 text-[11px] font-bold border ${
                                  cfg.cornerStyle === c.id
                                    ? "border-white bg-white/15 text-white"
                                    : "border-white/10 text-[#A1A1AA]"
                                }`}
                              >
                                {c.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[11px] text-[#A1A1AA] block">شدت شیشه</span>
                          <div className="grid grid-cols-2 gap-1">
                            {(
                              [
                                { id: "crystal", label: "کریستالی" },
                                { id: "frosted", label: "مات" },
                              ] as const
                            ).map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() => patchTheme({ glassStyle: g.id })}
                                className={`rounded-xl py-1.5 text-[11px] font-bold border ${
                                  cfg.glassStyle === g.id
                                    ? "border-white bg-white/15 text-white"
                                    : "border-white/10 text-[#A1A1AA]"
                                }`}
                              >
                                {g.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl bg-white/[0.04] px-3">
                        <IosSwitchRow
                          label="افکت متحرک کارت پلن‌ها"
                          description="در حالت خاموش فقط رنگ ثابت هر پلن نمایش داده می‌شود"
                          checked={Boolean(cfg.planEffectsEnabled)}
                          onChange={(next) =>
                            patchTheme({ planEffectsEnabled: next })
                          }
                        />
                      </div>
                    </div>
                  );
                })()}

                <div className="space-y-1">
                  <label
                    htmlFor="admin-new-pass"
                    className="text-[11px] text-[#A1A1AA] block"
                  >
                    تغییر رمز ورود مدیریت (خالی بگذارید تا تغییر نکند)
                  </label>
                  <input
                    id="admin-new-pass"
                    type="password"
                    autoComplete="new-password"
                    spellCheck={false}
                    dir="ltr"
                    value={newAdminPass}
                    onChange={(e) => setNewAdminPass(e.target.value)}
                    placeholder="رمز جدید (حداقل ۴ کاراکتر)…"
                    className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Thumb-Zone Floating Bottom Save Bar for Plans & Settings */}
      {(mainTab === "plans" || mainTab === "settings") && settings && (
        <div className="fixed bottom-0 inset-x-0 z-40 mx-auto max-w-[460px] px-4 pb-safe pt-2 pointer-events-none">
          <div className="liquid-glass-bottom-bar liquid-glass-rim pointer-events-auto p-3">
            <button
              type="button"
              disabled={savingSettings}
              onClick={handleSaveSettings}
              className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
            >
              {savingSettings ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>در حال ذخیره…</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {mainTab === "plans"
                      ? "ذخیره تغییرات پلن‌ها"
                      : "ذخیره کل تنظیمات"}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Reject Reason iOS Bottom Sheet */}
      <ConfirmSheet
        open={showResetHistoryConfirm}
        onClose={() => setShowResetHistoryConfirm(false)}
        loading={resettingHistory}
        title="پاک‌سازی تاریخچه سفارش‌ها"
        description="تمام سفارش‌های ثبت‌شده در فروشگاه اصلی به‌صورت کامل پاک می‌شوند. این عملیات فقط برای سوپر ادمین است و قابل بازگشت نیست."
        confirmLabel="بله، کل تاریخچه پاک شود"
        onConfirm={handleResetHistory}
      />

      <BottomSheet
        open={Boolean(showRejectFor)}
        onClose={() => setShowRejectFor(null)}
        title="رد سفارش و ارسال دلیل"
        subtitle={
          rejectTargetOrder
            ? `کد پیگیری ${toPersianDigits(rejectTargetOrder.orderCode)}`
            : undefined
        }
      >
        {showRejectFor && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {[
                "عکس فیش ناخوانا است",
                "مبلغ واریزی مطابقت ندارد",
                "تراکنش یافت نشد",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setRejectReasonMap((p) => ({
                      ...p,
                      [showRejectFor]: preset,
                    }))
                  }
                  className="liquid-glass-btn liquid-glass-rim px-3 py-1.5 text-xs font-bold text-white"
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              aria-label="دلیل رد سفارش"
              value={rejectReasonMap[showRejectFor] || ""}
              onChange={(e) =>
                setRejectReasonMap((p) => ({
                  ...p,
                  [showRejectFor]: e.target.value,
                }))
              }
              placeholder="دلیل رد سفارش…"
              className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none px-4 py-3 text-xs text-white"
            />
            <button
              type="button"
              onClick={() =>
                handleOrderAction(
                  showRejectFor,
                  "reject",
                  rejectReasonMap[showRejectFor]
                )
              }
              className="w-full rounded-[18px] bg-red-600 py-3.5 text-sm font-extrabold text-white shadow-[0_6px_20px_rgba(220,38,38,0.35)] active:scale-[0.97] transition-transform duration-150"
            >
              تایید و رد سفارش
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Delete Plan Confirmation Sheet */}
      <ConfirmSheet
        open={confirmDeletePlanIdx !== null}
        onClose={() => setConfirmDeletePlanIdx(null)}
        title="حذف پلن"
        description={
          confirmDeletePlanIdx !== null && settings?.plans[confirmDeletePlanIdx]
            ? `آیا مطمئن هستید که پلن «${settings.plans[confirmDeletePlanIdx].name}» حذف شود؟`
            : "آیا مطمئن هستید؟"
        }
        confirmLabel="بله، حذف شود"
        onConfirm={() => {
          if (confirmDeletePlanIdx !== null) {
            deletePlan(confirmDeletePlanIdx);
          }
          setConfirmDeletePlanIdx(null);
        }}
      />
    </>
  );
}
