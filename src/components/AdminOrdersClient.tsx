"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
import type { PublicAppSettings, ManagedPlan } from "@/lib/settings-store";
import {
  formatRelativeTimeFa,
  formatToman,
  toPersianDigits,
} from "@/lib/format";
import { ReceiptLightbox } from "./ReceiptLightbox";
import { Toast } from "./Toast";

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
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [ordRes, setRes] = await Promise.all([
        fetch("/api/orders", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (ordRes.ok) {
        const d = (await ordRes.json()) as { orders?: VpnOrder[] };
        if (d.orders) setOrders(d.orders);
      }
      if (setRes.ok) {
        const s = (await setRes.json()) as { settings?: PublicAppSettings };
        if (s.settings) setSettings(s.settings);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!adminPassword) return;
    fetchAll(false);
    const interval = setInterval(() => fetchAll(true), 6000);
    return () => clearInterval(interval);
  }, [adminPassword, fetchAll]);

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
        headers: { "Content-Type": "application/json" },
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
      <div className="flex-1 flex items-center justify-center px-5">
        <form
          onSubmit={handleLogin}
          className="liquid-glass-bar liquid-glass-rim w-full max-w-[360px] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-white" />
              <h1 className="text-base font-extrabold text-white">
                ورود به پنل مدیریت
              </h1>
            </div>
            <Link href="/" className="text-xs text-[#A1A1AA] hover:text-white">
              فروشگاه
            </Link>
          </div>

          <input
            type="password"
            autoFocus
            dir="ltr"
            value={pwInput}
            onChange={(e) => setPwInput(e.target.value)}
            placeholder="رمز عبور..."
            className="w-full rounded-2xl bg-black/70 border border-white/20 focus:border-white focus:outline-none px-4 py-3 text-sm text-white text-center tracking-widest placeholder:tracking-normal"
          />

          {pwError && (
            <p className="text-xs text-white text-center font-semibold">
              {pwError}
            </p>
          )}

          <button
            type="submit"
            disabled={pwChecking}
            className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center"
          >
            {pwChecking ? <Loader2 className="h-4 w-4 animate-spin" /> : "ورود"}
          </button>
        </form>
      </div>
    );
  }

  const pendingCount = orders.filter((o) => o.status === "pending").length;
  const approvedOrders = orders.filter((o) => o.status === "approved");
  const totalRevenue = approvedOrders.reduce((sum, o) => sum + o.amountToman, 0);
  const filteredOrders = orders.filter((o) =>
    filter === "all" ? true : o.status === filter
  );

  return (
    <>
      <Toast message={toastMsg} />
      <ReceiptLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />

      {/* Floating Island Header */}
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center text-white"
              aria-label="بازگشت به فروشگاه"
            >
              <ArrowRight className="h-4 w-4" />
            </Link>
            <span className="text-sm font-extrabold text-white">
              پنل مدیریت هوشمند
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              href="/admin/resellers"
              className="liquid-glass-btn liquid-glass-rim px-2.5 py-1.5 text-xs font-bold text-white"
            >
              نمایندگان
            </Link>
            <button
              type="button"
              onClick={() => fetchAll(false)}
              className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>بروزرسانی</span>
            </button>
          </div>
        </div>
      </header>

      {/* Quick Analytics Summary */}
      <div className="px-4 pt-4 grid grid-cols-3 gap-2">
        <div className="liquid-glass-bar liquid-glass-rim p-3 text-center">
          <p className="text-[10px] text-[#A1A1AA]">در انتظار</p>
          <p className="text-base font-extrabold text-white tabular-nums mt-0.5">
            {toPersianDigits(pendingCount)}
          </p>
        </div>
        <div className="liquid-glass-bar liquid-glass-rim p-3 text-center">
          <p className="text-[10px] text-[#A1A1AA]">تایید شده</p>
          <p className="text-base font-extrabold text-white tabular-nums mt-0.5">
            {toPersianDigits(approvedOrders.length)}
          </p>
        </div>
        <div className="liquid-glass-bar liquid-glass-rim p-3 text-center">
          <p className="text-[10px] text-[#A1A1AA]">فروش کل</p>
          <p className="text-xs font-extrabold text-white tabular-nums mt-1">
            {formatToman(totalRevenue)}
          </p>
        </div>
      </div>

      {/* Main 3-Tab Switcher */}
      <div className="px-4 pt-3 pb-2">
        <div className="liquid-glass-bar liquid-glass-rim p-1.5 grid grid-cols-3 gap-1 !rounded-[22px]">
          {(
            [
              { id: "orders", label: "سفارش‌ها", icon: ShoppingBag },
              { id: "plans", label: "پلن‌ها", icon: Layers },
              { id: "settings", label: "تنظیمات", icon: Sliders },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = mainTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setMainTab(t.id)}
                className={`relative rounded-[16px] py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                  active ? "text-black" : "text-[#A1A1AA] hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-main-tab"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    style={{ cornerShape: "squircle" } as React.CSSProperties}
                    className="absolute inset-0 rounded-[16px] bg-white"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Body */}
      <main className="flex-1 px-4 pt-2 pb-28 space-y-4">
        {mainTab === "orders" && (
          <>
            {/* Order Status Filter */}
            <div className="liquid-glass-bar liquid-glass-rim p-1 grid grid-cols-3 gap-1 !rounded-[20px]">
              {(
                [
                  { id: "pending", label: "در انتظار", count: pendingCount },
                  { id: "approved", label: "تایید شده", count: approvedOrders.length },
                  { id: "all", label: "همه", count: orders.length },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    style={{ cornerShape: "squircle" } as React.CSSProperties}
                    className={`rounded-[15px] py-2 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      active ? "bg-white/15 text-white" : "text-[#A1A1AA]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="tabular-nums text-[10px] opacity-80">
                      ({toPersianDigits(tab.count)})
                    </span>
                  </button>
                );
              })}
            </div>

            {loading ? (
              <>
                <AdminSkeletonCard />
                <AdminSkeletonCard />
              </>
            ) : filteredOrders.length === 0 ? (
              <div className="liquid-glass-bar liquid-glass-rim p-8 text-center space-y-2">
                <Sparkles className="mx-auto h-7 w-7 text-white" />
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
                      initial={{ opacity: 0, transform: "translateY(8px)" }}
                      animate={{ opacity: 1, transform: "translateY(0px)" }}
                      exit={{ opacity: 0, transform: "scale(0.96)" }}
                      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                      className="liquid-glass-bar liquid-glass-rim p-4 space-y-3.5"
                    >
                      {/* Uncropped Receipt Preview */}
                      <button
                        type="button"
                        onClick={() => setLightboxSrc(order.receiptDataUrl)}
                        className="group relative w-full h-64 overflow-hidden rounded-2xl bg-black border border-white/10 block p-2"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={order.receiptDataUrl}
                          alt={`فیش ${order.orderCode}`}
                          className="h-full w-full object-contain group-hover:scale-[1.02] transition-transform"
                        />
                        <span className="liquid-glass-btn liquid-glass-rim absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white">
                          <Maximize2 className="h-3.5 w-3.5" />
                          <span>بزرگنمایی</span>
                        </span>
                        <span className="liquid-glass-btn liquid-glass-rim absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium text-[#A1A1AA] tabular-nums">
                          <Clock className="h-3 w-3" />
                          {formatRelativeTimeFa(order.createdAt)}
                        </span>
                      </button>

                      {/* Order Info */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-lg font-extrabold text-white tabular-nums">
                              {formatToman(order.amountToman)} تومان
                            </span>
                            <span className="rounded-full bg-white text-black px-2.5 py-0.5 text-[10px] font-extrabold">
                              {order.orderType === "renewal" ? "تمدید" : "جدید"}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#A1A1AA] tabular-nums flex items-center gap-1.5 flex-wrap">
                            <span>
                              {order.planName} ({order.trafficLabel}) •{" "}
                              {toPersianDigits(order.durationMonths)} ماهه
                            </span>
                            {order.customerContact && (
                              <span dir="ltr">• {order.customerContact}</span>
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
                            className="liquid-cta-primary w-full flex items-center justify-center gap-2 py-3.5 px-4 text-sm font-extrabold"
                          >
                            {phase === "loading" ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>در حال ساخت اشتراک...</span>
                              </>
                            ) : phase === "success" ? (
                              <>
                                <Check className="h-5 w-5 stroke-[3]" />
                                <span>تایید شد ✓</span>
                              </>
                            ) : (
                              <>
                                <Check className="h-4 w-4 stroke-[2.5]" />
                                <span>تایید و ساخت آنی اشتراک</span>
                              </>
                            )}
                          </button>

                          {showRejectFor === order.id ? (
                            <div className="space-y-2 pt-1">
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
                                        [order.id]: preset,
                                      }))
                                    }
                                    className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white hover:bg-white/20"
                                  >
                                    {preset}
                                  </button>
                                ))}
                              </div>
                              <input
                                type="text"
                                value={rejectReasonMap[order.id] || ""}
                                onChange={(e) =>
                                  setRejectReasonMap((p) => ({
                                    ...p,
                                    [order.id]: e.target.value,
                                  }))
                                }
                                placeholder="دلیل رد سفارش..."
                                className="w-full rounded-xl bg-black/70 border border-white/20 px-3 py-2 text-xs text-white"
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOrderAction(
                                      order.id,
                                      "reject",
                                      rejectReasonMap[order.id]
                                    )
                                  }
                                  className="rounded-full bg-white/15 py-2.5 text-xs font-bold text-white"
                                >
                                  تایید رد سفارش
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShowRejectFor(null)}
                                  className="rounded-full bg-white/5 py-2.5 text-xs text-[#A1A1AA]"
                                >
                                  انصراف
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={phase !== "idle"}
                              onClick={() => setShowRejectFor(order.id)}
                              className="liquid-glass-btn liquid-glass-rim w-full flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-[#A1A1AA] hover:text-white"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>رد سفارش</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-xs font-bold flex items-center justify-between text-white">
                          <span>
                            {order.status === "approved"
                              ? "تایید شده ✓"
                              : "رد شده"}
                          </span>
                          {order.subscriptionUrl && (
                            <Link
                              href={`/sub/${order.id}`}
                              className="underline text-[11px]"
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
            {/* Durations Editor */}
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                تخفیف مدت‌ها (تومان در هر ماه)
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {settings.durations.map((dur, idx) => (
                  <div key={dur.months} className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA] block">
                      {dur.label}
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      value={dur.discountPerMonth}
                      onChange={(e) => {
                        const next = settings.durations.map((d, i) =>
                          i === idx
                            ? { ...d, discountPerMonth: Number(e.target.value) || 0 }
                            : d
                        );
                        setSettings({ ...settings, durations: next });
                      }}
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-2.5 py-2 text-xs text-white tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Plans List Editor */}
            {settings.plans.map((plan, idx) => (
              <div
                key={plan.id}
                className="liquid-glass-bar liquid-glass-rim p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-white">
                    {plan.name || "پلن"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updatePlan(idx, { enabled: !plan.enabled })}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        plan.enabled
                          ? "bg-white text-black"
                          : "bg-white/10 text-[#A1A1AA]"
                      }`}
                    >
                      {plan.enabled ? "فعال" : "غیرفعال"}
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePlan(idx, { popular: !plan.popular })}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        plan.popular
                          ? "bg-white text-black"
                          : "bg-white/10 text-[#A1A1AA]"
                      }`}
                    >
                      پیشنهادی
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePlan(idx)}
                      className="h-7 w-7 rounded-full bg-white/10 flex items-center justify-center text-[#A1A1AA] hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA]">نام پلن</label>
                    <input
                      type="text"
                      value={plan.name}
                      onChange={(e) => updatePlan(idx, { name: e.target.value })}
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA]">عنوان حجم</label>
                    <input
                      type="text"
                      value={plan.trafficLabel}
                      onChange={(e) =>
                        updatePlan(idx, { trafficLabel: e.target.value })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA]">
                      قیمت ماهانه (تومان)
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      value={plan.monthlyPrice}
                      onChange={(e) =>
                        updatePlan(idx, {
                          monthlyPrice: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-xs text-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA]">
                      حجم پنل (GB، ۰=نامحدود)
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      value={plan.dataLimitGB}
                      onChange={(e) =>
                        updatePlan(idx, {
                          dataLimitGB: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-xs text-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA]">
                      تعداد دستگاه
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      value={plan.devices}
                      onChange={(e) =>
                        updatePlan(idx, { devices: Number(e.target.value) || 1 })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-xs text-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA]">
                      توضیح کوتاه
                    </label>
                    <input
                      type="text"
                      value={plan.subtitle}
                      onChange={(e) =>
                        updatePlan(idx, { subtitle: e.target.value })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-xs text-white"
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
              <Plus className="h-4 w-4" />
              <span>افزودن پلن جدید</span>
            </button>

            <button
              type="button"
              disabled={savingSettings}
              onClick={handleSaveSettings}
              className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
            >
              {savingSettings ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>ذخیره تغییرات پلن‌ها</span>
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
                  <label className="text-[11px] text-[#A1A1AA]">
                    شماره کارت ۱۶ رقمی
                  </label>
                  <input
                    type="text"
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
                    className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA]">نام بانک</label>
                    <input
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
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA]">
                      نام صاحب کارت
                    </label>
                    <input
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
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Pasarguard & Telegram Controls */}
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                پنل Pasarguard و ربات تلگرام
              </h2>
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#A1A1AA]">
                    آدرس پنل Pasarguard (اختیاری)
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    placeholder="https://panel.yourdomain.com"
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
                    className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={testingTelegram}
                  onClick={handleTestTelegram}
                  className="liquid-glass-btn liquid-glass-rim w-full py-2.5 text-xs font-bold text-white flex items-center justify-center gap-2"
                >
                  {testingTelegram ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>ارسال پیام تست به تلگرام</span>
                </button>
              </div>
            </div>

            {/* Brand, Maintenance, Referral & Password */}
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-white">
                  تنظیمات سایت و امنیت
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      maintenanceMode: !settings.maintenanceMode,
                    })
                  }
                  className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                    settings.maintenanceMode
                      ? "bg-white text-black"
                      : "bg-white/10 text-[#A1A1AA]"
                  }`}
                >
                  {settings.maintenanceMode ? "حالت تعمیرات: روشن" : "سایت آنلاین"}
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#A1A1AA]">نام سرویس</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settings.brandName}
                    onChange={(e) =>
                      setSettings({ ...settings, brandName: e.target.value })
                    }
                    className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-[#A1A1AA]">
                    تغییر رمز ورود مدیریت (خالی بگذارید تا تغییر نکند)
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    value={newAdminPass}
                    onChange={(e) => setNewAdminPass(e.target.value)}
                    placeholder="رمز جدید (حداقل ۴ کاراکتر)"
                    className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={savingSettings}
              onClick={handleSaveSettings}
              className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
            >
              {savingSettings ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>ذخیره کل تنظیمات</span>
            </button>
          </div>
        )}
      </main>
    </>
  );
}
