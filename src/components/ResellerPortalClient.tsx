"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  LogOut,
  Maximize2,
  Plus,
  RefreshCw,
  Save,
  Send,
  Sliders,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  ACCENT_THEMES,
  computePlanWholesale,
  type AccentTheme,
} from "@/lib/plans";
import {
  DEFAULT_THEME_CONFIG,
  SURFACE_MODES,
  CARD_EFFECT_OPTIONS,
  PLAN_BADGE_PRESETS,
  resolveThemePalette,
  type LayoutTemplate,
  type ResellerThemeConfig,
  type SurfaceMode,
} from "@/lib/themes";
import type { VpnOrder } from "@/lib/orders-store";
import type { ManagedPlan, PlanCardEffect } from "@/lib/settings-store";
import type { WalletTransaction } from "@/lib/platform-store";
import { compressReceiptImage } from "@/lib/image-compress";
import {
  formatRelativeTimeFa,
  formatToman,
  toPersianDigits,
} from "@/lib/format";
import { ReceiptLightbox } from "./ReceiptLightbox";
import { Toast } from "./Toast";
import { BottomSheet } from "./BottomSheet";
import { IosSwitchRow, SegmentedControl, ConfirmSheet } from "./AppleUiPrimitives";
import { ResellerOnboardingWizard } from "./ResellerOnboardingWizard";

export type ResellerTab = "overview" | "orders" | "settings" | "customers";

interface ResellerData {
  id: string;
  slug: string;
  brandName: string;
  logoDataUrl?: string;
  accentTheme: AccentTheme;
  themeConfig?: ResellerThemeConfig;
  cardNumber: string;
  cardHolder: string;
  whatsappUrl: string;
  telegramSupportUrl?: string;
  baleSupportUrl?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  approvalEtaText?: string;
  walletBalance: number;
  wholesalePrices: Record<string, number>;
  retailPlans: ManagedPlan[];
  trialEnabled: boolean;
}

interface ResellerCustomerRow {
  id: string;
  phone: string;
  referralCode: string;
  invitedCount: number;
  bonusDaysEarned: number;
  latestPlanName: string | null;
  remainingDays: number | null;
  status: "active" | "expiring" | "expired" | null;
  statusLabel: string;
}

export function ResellerPortalClient({
  initialTab = "overview",
}: {
  initialTab?: ResellerTab;
}) {
  const router = useRouter();
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<ResellerTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [reseller, setReseller] = useState<ResellerData | null>(null);
  const [kpis, setKpis] = useState({
    netProfitThisMonth: 0,
    walletBalance: 0,
    pendingOrdersCount: 0,
    activeCustomersCount: 0,
  });
  const [orders, setOrders] = useState<VpnOrder[]>([]);
  const [customers, setCustomers] = useState<ResellerCustomerRow[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [customerFilter, setCustomerFilter] = useState<"all" | "expiring">("all");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [rejectTargetOrder, setRejectTargetOrder] = useState<VpnOrder | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [confirmDeletePlanIdx, setConfirmDeletePlanIdx] = useState<number | null>(null);
  const [settingsSection, setSettingsSection] = useState<"brand" | "plans" | "payment">("brand");
  const [showWizard, setShowWizard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingBot, setTestingBot] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 2500);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("pn_reseller_token");
      const res = await fetch("/api/reseller/dashboard", {
        cache: "no-store",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.status === 401) {
        router.replace("/reseller/login");
        return;
      }
      const data = await res.json();
      if (data.reseller) {
        setReseller(data.reseller);
        if (
          typeof window !== "undefined" &&
          localStorage.getItem(`pn_reseller_tour_done_${data.reseller.id}`) !== "1" &&
          (!data.reseller.cardNumber || !data.reseller.telegramBotToken)
        ) {
          setShowWizard(true);
        }
      }
      if (data.kpis) setKpis(data.kpis);
      if (data.orders) setOrders(data.orders);
      if (data.customers) setCustomers(data.customers);
      if (data.transactions) setTransactions(data.transactions);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleOrderAction = async (
    id: string,
    action: "approve" | "reject",
    reason?: string
  ) => {
    setActionBusy(id);
    try {
      const token = localStorage.getItem("pn_reseller_token");
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action, rejectionReason: reason }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "خطا در عملیات");
        return;
      }
      setRejectTargetOrder(null);
      setRejectReason("");
      showToast(
        action === "approve"
          ? "تایید شد، مبلغ عمده کسر و اشتراک ساخته شد ✓"
          : "سفارش رد شد"
      );
      await loadDashboard();
    } finally {
      setActionBusy(null);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !reseller) return;
    try {
      const compressed = await compressReceiptImage(file);
      setReseller({ ...reseller, logoDataUrl: compressed.dataUrl });
      showToast("لوگو آماده شد؛ برای اعمال نهایی ذخیره را بزنید");
    } catch {
      showToast("خطا در خواندن تصویر لوگو");
    }
  };

  const handleSaveSettings = async (): Promise<boolean> => {
    if (!reseller || saving) return false;
    setSaving(true);
    try {
      const token = localStorage.getItem("pn_reseller_token");
      const res = await fetch("/api/reseller/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          brandName: reseller.brandName,
          logoDataUrl: reseller.logoDataUrl || "",
          accentTheme: reseller.themeConfig?.accentTheme ?? reseller.accentTheme,
          themeConfig: reseller.themeConfig ?? {
            ...DEFAULT_THEME_CONFIG,
            accentTheme: reseller.accentTheme,
          },
          cardNumber: reseller.cardNumber,
          cardHolder: reseller.cardHolder,
          whatsappUrl: reseller.whatsappUrl,
          telegramSupportUrl: reseller.telegramSupportUrl || "",
          baleSupportUrl: reseller.baleSupportUrl || "",
          telegramBotToken: reseller.telegramBotToken || "",
          telegramChatId: reseller.telegramChatId || "",
          approvalEtaText: reseller.approvalEtaText || "زیر ۲ دقیقه",
          trialEnabled: reseller.trialEnabled,
          retailPlans: reseller.retailPlans,
        }),
      });
      const data = (await res.json()) as {
        reseller?: ResellerData;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error || "خطا در ذخیره تنظیمات");
        return false;
      }
      if (data.reseller) setReseller(data.reseller);
      showToast("تنظیمات فروشگاه و ربات شما ذخیره شد ✓");
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleTestTelegramBot = async () => {
    if (!reseller || testingBot) return;
    setTestingBot(true);
    try {
      const token = localStorage.getItem("pn_reseller_token");
      const res = await fetch("/api/reseller/test-telegram", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          telegramBotToken: reseller.telegramBotToken,
          telegramChatId: reseller.telegramChatId,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "خطا در تست ربات");
        return;
      }
      showToast("ربات تلگرام متصل شد و پیام تست ارسال شد ✓");
    } finally {
      setTestingBot(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("pn_reseller_token");
    document.cookie = "pn_reseller_token=; Max-Age=0; path=/";
    router.replace("/reseller/login");
  };

  const navItems: { id: ResellerTab; label: string; href: string; icon: typeof Wallet }[] = [
    { id: "overview", label: "داشبورد", href: "/reseller", icon: Wallet },
    { id: "orders", label: "سفارش‌ها", href: "/reseller/orders", icon: ShoppingBag },
    { id: "customers", label: "مشتری‌ها", href: "/reseller/customers", icon: Users },
    { id: "settings", label: "شخصی‌سازی", href: "/reseller/settings", icon: Sliders },
  ];

  const activeThemeConfig: ResellerThemeConfig = reseller?.themeConfig ?? {
    ...DEFAULT_THEME_CONFIG,
    accentTheme: reseller?.accentTheme ?? "mono",
  };
  const previewTheme = resolveThemePalette(
    activeThemeConfig,
    reseller?.accentTheme ?? "mono"
  );

  const updateThemeConfig = (patch: Partial<ResellerThemeConfig>) => {
    if (!reseller) return;
    const nextCfg: ResellerThemeConfig = {
      ...activeThemeConfig,
      ...patch,
    };
    setReseller({
      ...reseller,
      accentTheme: nextCfg.accentTheme,
      themeConfig: nextCfg,
    });
  };

  const filteredCustomers =
    customerFilter === "expiring"
      ? customers.filter((c) => c.status === "expiring" || c.status === "expired")
      : customers;

  return (
    <div
      className="min-h-dvh flex flex-col relative"
      style={
        reseller
          ? {
              backgroundColor: previewTheme.surface.bg,
              color: previewTheme.surface.textPrimary,
            }
          : undefined
      }
    >
      <Toast message={toast} />
      <ReceiptLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />

      {/* Dynamic Reseller Accent Ambient Glow */}
      {reseller && (
        <div
          className="fixed inset-x-0 top-0 h-72 pointer-events-none z-0"
          style={{
            background: `radial-gradient(70% 60% at 50% 0%, ${previewTheme.glowRgba} 0%, transparent 100%)`,
          }}
        />
      )}

      {/* Floating Island Header */}
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div
          className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between gap-2"
          style={
            reseller && previewTheme.surface.isLight
              ? { background: "rgba(255,255,255,0.85)", color: "#09090B" }
              : undefined
          }
        >
          <div className="flex items-center gap-2 min-w-0 px-1">
            {reseller?.logoDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={reseller.logoDataUrl}
                alt={reseller.brandName}
                width={80}
                height={20}
                className="h-5 w-auto max-w-[80px] object-contain"
              />
            ) : null}
            <span
              className="text-sm font-extrabold truncate"
              style={{ color: previewTheme.surface.textPrimary }}
            >
              {reseller ? reseller.brandName : "پنل نماینده"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {reseller && (
              <Link
                href={`/s/${reseller.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass-btn liquid-glass-rim px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1"
                style={{ color: previewTheme.surface.textPrimary }}
              >
                <span>فروشگاه</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center"
              style={{ color: previewTheme.surface.textSecondary }}
              aria-label="خروج از حساب"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Apple Segmented Navigation Pills */}
      <div className="px-4 pt-4 relative z-10">
        <SegmentedControl
          layoutId="reseller-main-tab"
          ariaLabel="بخش‌های پنل نماینده"
          value={tab}
          onChange={(next) => {
            setTab(next);
            const found = navItems.find((n) => n.id === next);
            if (found) router.push(found.href);
          }}
          activeBg={previewTheme.primaryBg}
          activeText={previewTheme.primaryText}
          inactiveText={previewTheme.surface.textSecondary}
          options={navItems.map((item) => {
            const Icon = item.icon;
            return {
              id: item.id,
              label: item.label,
              badge:
                item.id === "orders" && kpis.pendingOrdersCount > 0
                  ? toPersianDigits(kpis.pendingOrdersCount)
                  : undefined,
              icon: <Icon className="h-3.5 w-3.5" aria-hidden="true" />,
            };
          })}
        />
      </div>

      <main className="flex-1 px-4 pt-4 pb-32 space-y-4 relative z-10">
        {loading || !reseller ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="liquid-glass-bar liquid-glass-rim h-20 skeleton-shimmer"
                />
              ))}
            </div>
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <div className="h-4 w-32 rounded-lg skeleton-shimmer" />
              <div className="h-12 w-full rounded-xl skeleton-shimmer" />
              <div className="h-12 w-full rounded-xl skeleton-shimmer" />
            </div>
          </div>
        ) : (
          <>
            {tab === "overview" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-1">
                    <p
                      className="text-[11px]"
                      style={{ color: previewTheme.surface.textSecondary }}
                    >
                      سود خالص این ماه
                    </p>
                    <p
                      className="text-lg font-extrabold tabular-nums"
                      style={{ color: previewTheme.surface.textPrimary }}
                    >
                      {formatToman(kpis.netProfitThisMonth)}
                    </p>
                    <p
                      className="text-[10px]"
                      style={{ color: previewTheme.surface.textSecondary }}
                    >
                      تومان
                    </p>
                  </div>
                  <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-1">
                    <p
                      className="text-[11px]"
                      style={{ color: previewTheme.surface.textSecondary }}
                    >
                      موجودی کیف پول
                    </p>
                    <p
                      className="text-lg font-extrabold tabular-nums"
                      style={{ color: previewTheme.surface.textPrimary }}
                    >
                      {formatToman(kpis.walletBalance)}
                    </p>
                    <p
                      className="text-[10px]"
                      style={{ color: previewTheme.surface.textSecondary }}
                    >
                      تومان
                    </p>
                  </div>
                  <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-1">
                    <p
                      className="text-[11px]"
                      style={{ color: previewTheme.surface.textSecondary }}
                    >
                      سفارش‌های در انتظار
                    </p>
                    <p
                      className="text-lg font-extrabold tabular-nums"
                      style={{ color: previewTheme.surface.textPrimary }}
                    >
                      {toPersianDigits(kpis.pendingOrdersCount)}
                    </p>
                  </div>
                  <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-1">
                    <p
                      className="text-[11px]"
                      style={{ color: previewTheme.surface.textSecondary }}
                    >
                      مشتریان فعال
                    </p>
                    <p
                      className="text-lg font-extrabold tabular-nums"
                      style={{ color: previewTheme.surface.textPrimary }}
                    >
                      {toPersianDigits(kpis.activeCustomersCount)}
                    </p>
                  </div>
                </div>

                {/* Quick Actions & Storefront Link (simplifies daily workflow) */}
                <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white">
                        لینک فروشگاه اختصاصی شما
                      </p>
                      <p dir="ltr" className="text-[11px] text-[#A1A1AA] text-right truncate mt-0.5">
                        /s/{reseller.slug}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const url =
                          typeof window !== "undefined"
                            ? `${window.location.origin}/s/${reseller.slug}`
                            : `/s/${reseller.slug}`;
                        navigator.clipboard?.writeText(url);
                        showToast("لینک فروشگاه کپی شد ✓");
                      }}
                      style={{
                        background: previewTheme.primaryBg,
                        color: previewTheme.primaryText,
                      }}
                      className="liquid-cta-primary shrink-0 px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>کپی لینک</span>
                    </button>
                  </div>

                  {kpis.pendingOrdersCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setTab("orders");
                        router.push("/reseller/orders");
                      }}
                      className="w-full rounded-2xl bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2.5 text-xs font-extrabold text-emerald-300 flex items-center justify-between"
                    >
                      <span>
                        {toPersianDigits(kpis.pendingOrdersCount)} سفارش منتظر تایید شماست
                      </span>
                      <span>مشاهده و تایید ←</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowWizard(true)}
                    className="w-full rounded-2xl bg-white/[0.05] border border-white/10 px-3.5 py-2 text-[11px] font-bold text-white/90 flex items-center justify-between hover:bg-white/10 transition-colors duration-150"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span>راه‌اندازی قدم‌به‌قدم پنل (ویزارد هوشمند)</span>
                    </span>
                    <span className="text-emerald-400">شروع ←</span>
                  </button>

                  {(!reseller.cardNumber || !reseller.telegramBotToken) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsSection("payment");
                        setTab("settings");
                        router.push("/reseller/settings");
                      }}
                      className="w-full rounded-2xl bg-amber-500/10 border border-amber-400/30 px-3.5 py-2 text-[11px] font-bold text-amber-300 flex items-center justify-between"
                    >
                      <span>تنظیم شماره کارت و ربات تلگرام تکمیل نشده</span>
                      <span>تنظیم سریع ←</span>
                    </button>
                  )}
                </div>

                {/* Recent Wallet Transactions — Apple Grouped List */}
                <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2
                      className="text-sm font-extrabold"
                      style={{ color: previewTheme.surface.textPrimary }}
                    >
                      تراکنش‌های کیف پول
                    </h2>
                    <button
                      type="button"
                      onClick={loadDashboard}
                      className="text-xs inline-flex items-center gap-1 transition-opacity duration-150 opacity-80 hover:opacity-100"
                      style={{ color: previewTheme.surface.textSecondary }}
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>بروزرسانی</span>
                    </button>
                  </div>
                  {transactions.length === 0 ? (
                    <p
                      className="text-xs"
                      style={{ color: previewTheme.surface.textSecondary }}
                    >
                      تراکنشی ثبت نشده است.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/[0.08] rounded-2xl bg-white/[0.03] px-3.5">
                      {transactions.slice(0, 8).map((tx) => (
                        <div
                          key={tx.id}
                          className="py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {tx.note}
                            </p>
                            <p className="text-[10px] text-[#A1A1AA] mt-0.5">
                              {formatRelativeTimeFa(tx.createdAt)}
                            </p>
                          </div>
                          <div className="text-left tabular-nums shrink-0">
                            <p
                              className={`text-xs font-extrabold ${
                                tx.amount >= 0 ? "text-emerald-400" : "text-red-400"
                              }`}
                              dir="ltr"
                            >
                              {tx.amount >= 0 ? "+" : ""}
                              {formatToman(tx.amount)}
                            </p>
                            <p className="text-[10px] text-[#A1A1AA]">
                              مانده: {formatToman(tx.balanceAfter)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "orders" && (
              <div className="space-y-3.5">
                {orders.length === 0 ? (
                  <div className="liquid-glass-bar liquid-glass-rim p-8 text-center text-sm text-[#A1A1AA]">
                    هنوز سفارشی ثبت نشده است.
                  </div>
                ) : (
                  orders.map((order) => (
                    <div
                      key={order.id}
                      className="liquid-glass-bar liquid-glass-rim p-4 space-y-3"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxSrc(order.receiptDataUrl)}
                        aria-label={`بزرگنمایی فیش ${order.orderCode}`}
                        className="relative w-full h-56 overflow-hidden rounded-2xl bg-black border border-white/10 block p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={order.receiptDataUrl}
                          alt={order.orderCode}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                        <span className="liquid-glass-btn liquid-glass-rim absolute bottom-2 left-2 px-2.5 py-1 text-[10px] font-bold text-white inline-flex items-center gap-1">
                          <Maximize2 className="h-3 w-3" aria-hidden="true" />
                          <span>بزرگنمایی</span>
                        </span>
                      </button>

                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-base font-extrabold text-white tabular-nums">
                            {formatToman(order.amountToman)} تومان
                          </p>
                          <p className="text-xs text-[#A1A1AA] tabular-nums">
                            {order.planName} • {toPersianDigits(order.durationMonths)} ماهه
                            {order.customerPhone ? ` • ${order.customerPhone}` : ""}
                          </p>
                          <p className="text-[11px] text-[#A1A1AA] tabular-nums">
                            هزینه عمده: {formatToman(order.wholesaleToman ?? 0)} تومان
                          </p>
                        </div>
                        <span dir="ltr" className="text-xs font-bold text-white shrink-0">
                          {order.orderCode}
                        </span>
                      </div>

                      {order.status === "pending" ? (
                        <div className="space-y-2">
                          <button
                            type="button"
                            disabled={actionBusy === order.id}
                            onClick={() => handleOrderAction(order.id, "approve")}
                            style={{
                              background: previewTheme.primaryBg,
                              color: previewTheme.primaryText,
                            }}
                            className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
                          >
                            {actionBusy === order.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <>
                                <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                                <span>تایید و ساخت آنی اشتراک</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={actionBusy === order.id}
                            onClick={() => {
                              setRejectReason("");
                              setRejectTargetOrder(order);
                            }}
                            className="w-full rounded-[18px] bg-red-600/15 border border-red-500/40 py-2.5 text-xs font-bold text-red-300 flex items-center justify-center gap-1.5 active:scale-[0.97] transition-[transform,background-color] duration-150"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>رد سفارش</span>
                          </button>
                        </div>
                      ) : (
                        <div
                          className={`rounded-2xl border px-3.5 py-2 text-xs font-bold flex justify-between ${
                            order.status === "approved"
                              ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                              : "bg-red-600/15 border-red-500/40 text-red-300"
                          }`}
                        >
                          <span>
                            {order.status === "approved" ? "تایید شده" : "رد شده"}
                          </span>
                          <span>{formatRelativeTimeFa(order.updatedAt)}</span>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "customers" && (
              <div className="space-y-3">
                <SegmentedControl
                  layoutId="reseller-customer-filter"
                  ariaLabel="فیلتر وضعیت مشتریان"
                  value={customerFilter}
                  onChange={setCustomerFilter}
                  activeBg={previewTheme.primaryBg}
                  activeText={previewTheme.primaryText}
                  inactiveText={previewTheme.surface.textSecondary}
                  options={[
                    {
                      id: "all",
                      label: `همه (${toPersianDigits(customers.length)})`,
                    },
                    {
                      id: "expiring",
                      label: "در حال انقضا",
                    },
                  ]}
                />

                {filteredCustomers.length === 0 ? (
                  <div className="liquid-glass-bar liquid-glass-rim p-6 text-center text-xs text-[#A1A1AA]">
                    مشتری‌ای یافت نشد.
                  </div>
                ) : (
                  <div className="liquid-glass-bar liquid-glass-rim divide-y divide-white/[0.08] px-4">
                    {filteredCustomers.map((c) => (
                      <div
                        key={c.id}
                        className="py-3.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p dir="ltr" className="text-sm font-extrabold text-white text-right truncate">
                            {c.phone}
                          </p>
                          <p className="text-xs text-[#A1A1AA] mt-0.5">
                            {c.latestPlanName || "بدون اشتراک"} •{" "}
                            {c.remainingDays !== null
                              ? `${toPersianDigits(c.remainingDays)} روز مانده`
                              : c.statusLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const msg = `سلام! اشتراک ${reseller.brandName} شما رو به اتمام است. برای تمدید با ۱ کلیک وارد لینک زیر شوید:\n${window.location.origin}/s/${reseller.slug}/account`;
                            navigator.clipboard?.writeText(msg);
                            showToast("پیام یادآوری تمدید کپی شد ✓");
                          }}
                          className="liquid-glass-btn liquid-glass-rim shrink-0 px-3 py-2 text-[11px] font-bold text-white inline-flex items-center gap-1.5"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>یادآوری</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === "settings" && (
              <div className="space-y-4">
                {/* 3-Step Guided Setup Progress Bar (makes setup effortless for any reseller) */}
                <div className="liquid-glass-bar liquid-glass-rim p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-white">راهنمای سریع راه‌اندازی فروشگاه</span>
                    <span className="text-emerald-400">
                      {[
                        Boolean(reseller.brandName.trim()),
                        reseller.retailPlans.length > 0,
                        Boolean(reseller.cardNumber.trim() && reseller.telegramBotToken?.trim()),
                      ].filter(Boolean).length}{" "}
                      از ۳ کامل
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setSettingsSection("brand")}
                      className={`rounded-xl px-2 py-1.5 border text-center ${
                        reseller.brandName.trim()
                          ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                          : "border-white/15 text-[#A1A1AA]"
                      }`}
                    >
                      {reseller.brandName.trim() ? "✓ " : "۱. "}نام و ظاهر
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettingsSection("plans")}
                      className={`rounded-xl px-2 py-1.5 border text-center ${
                        reseller.retailPlans.length > 0
                          ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                          : "border-white/15 text-[#A1A1AA]"
                      }`}
                    >
                      {reseller.retailPlans.length > 0 ? "✓ " : "۲. "}قیمت‌ها
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettingsSection("payment")}
                      className={`rounded-xl px-2 py-1.5 border text-center ${
                        reseller.cardNumber.trim() && reseller.telegramBotToken?.trim()
                          ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                          : "border-amber-400/40 bg-amber-500/10 text-amber-300"
                      }`}
                    >
                      {reseller.cardNumber.trim() && reseller.telegramBotToken?.trim()
                        ? "✓ "
                        : "۳. "}
                      کارت و ربات
                    </button>
                  </div>
                </div>

                <SegmentedControl
                  layoutId="reseller-settings-subtab"
                  ariaLabel="بخش‌های تنظیمات"
                  value={settingsSection}
                  onChange={setSettingsSection}
                  activeBg={previewTheme.primaryBg}
                  activeText={previewTheme.primaryText}
                  inactiveText={previewTheme.surface.textSecondary}
                  options={[
                    { id: "brand", label: "۱. ظاهر" },
                    { id: "plans", label: "۲. پلن‌ها" },
                    { id: "payment", label: "۳. کارت و ربات" },
                  ]}
                />

                {/* Brand, Logo & Color Palette */}
                {settingsSection === "brand" && (
                <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3.5">
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-[11px] text-[#D4D4D8] leading-relaxed">
                    💡 <strong className="text-white">راهنما:</strong> اسم و لوگوی فروشگاهتان را بگذارید و رنگ دلخواه را بزنید؛ پایین صفحه پیش‌نمایش زنده را می‌بینید.
                  </div>
                  <h2 className="text-sm font-extrabold text-white">
                    برند، لوگو و پالت رنگی اختصاصی
                  </h2>

                  <div className="space-y-1">
                    <label className="text-[11px] text-[#A1A1AA]">نام برند شما</label>
                    <input
                      type="text"
                      value={reseller.brandName}
                      onChange={(e) =>
                        setReseller({ ...reseller, brandName: e.target.value })
                      }
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                    />
                  </div>

                  {/* Logo Upload */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] text-[#A1A1AA] block">
                      لوگوی اختصاصی (در هدر فروشگاه و پنل شما نمایش داده می‌شود)
                    </label>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="liquid-glass-btn liquid-glass-rim flex-1 py-2.5 px-3 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>
                          {reseller.logoDataUrl ? "تغییر لوگو" : "آپلود تصویر لوگو"}
                        </span>
                      </button>
                      {reseller.logoDataUrl && (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={reseller.logoDataUrl}
                            alt="logo preview"
                            className="h-9 w-16 rounded-xl bg-black/60 border border-white/15 object-contain p-1"
                          />
                          <button
                            type="button"
                            aria-label="حذف لوگو"
                            onClick={() =>
                              setReseller({ ...reseller, logoDataUrl: "" })
                            }
                            className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center text-[#A1A1AA] hover:text-white active:scale-[0.95] transition-[transform,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Smart Theme Customizer (Surface, Accent + Custom Hex, Glass, Corners) */}
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1.5">
                      <label className="text-[11px] text-[#A1A1AA]">حالت پس‌زمینه (Theme Surface)</label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(Object.keys(SURFACE_MODES) as SurfaceMode[]).map((sm) => {
                          const s = SURFACE_MODES[sm];
                          const active = activeThemeConfig.surfaceMode === sm;
                          return (
                            <button
                              key={sm}
                              type="button"
                              onClick={() => updateThemeConfig({ surfaceMode: sm })}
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
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-[#A1A1AA]">رنگ اصلی و دکمه‌ها</label>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-[#A1A1AA]">رنگ دلخواه:</span>
                          <input
                            type="color"
                            value={activeThemeConfig.customAccentHex || previewTheme.primaryBg}
                            onChange={(e) =>
                              updateThemeConfig({ customAccentHex: e.target.value })
                            }
                            className="h-6 w-7 rounded bg-transparent cursor-pointer border-0 p-0"
                          />
                          {activeThemeConfig.customAccentHex && (
                            <button
                              type="button"
                              onClick={() => updateThemeConfig({ customAccentHex: "" })}
                              className="text-[10px] text-[#A1A1AA] underline"
                            >
                              ریست
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(Object.keys(ACCENT_THEMES) as AccentTheme[]).map((k) => {
                          const th = ACCENT_THEMES[k];
                          const active =
                            !activeThemeConfig.customAccentHex &&
                            activeThemeConfig.accentTheme === k;
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() =>
                                updateThemeConfig({ accentTheme: k, customAccentHex: "" })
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
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#A1A1AA]">سبک گوشه‌ها</label>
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
                              onClick={() => updateThemeConfig({ cornerStyle: c.id })}
                              className={`rounded-xl py-1.5 text-[11px] font-bold border ${
                                activeThemeConfig.cornerStyle === c.id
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
                        <label className="text-[11px] text-[#A1A1AA]">شدت شیشه</label>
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
                              onClick={() => updateThemeConfig({ glassStyle: g.id })}
                              className={`rounded-xl py-1.5 text-[11px] font-bold border ${
                                activeThemeConfig.glassStyle === g.id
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

                    {/* Storefront Layout Template */}
                    <div className="space-y-1.5 pt-1">
                      <label className="text-[11px] text-[#A1A1AA] block">
                        تمپلیت و چیدمان صفحه فروشگاه
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            {
                              id: "classic",
                              label: "کلاسیک",
                              desc: "لوگو در هدر",
                            },
                            {
                              id: "centered-hero",
                              label: "لوگوی بزرگ وسط",
                              desc: "نمایش مرکزی لوگو",
                            },
                            {
                              id: "compact",
                              label: "فشرده",
                              desc: "بدون فضای خالی",
                            },
                          ] as { id: LayoutTemplate; label: string; desc: string }[]
                        ).map((tpl) => {
                          const active =
                            (activeThemeConfig.layoutTemplate ?? "classic") === tpl.id;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() =>
                                updateThemeConfig({ layoutTemplate: tpl.id })
                              }
                              className={`rounded-xl py-2 px-2 text-center border transition-colors duration-150 ${
                                active
                                  ? "border-white bg-white/15 text-white"
                                  : "border-white/10 text-[#A1A1AA]"
                              }`}
                            >
                              <p className="text-[11px] font-extrabold">{tpl.label}</p>
                              <p className="text-[9px] opacity-75 mt-0.5">{tpl.desc}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Plan Card Animated Effects Toggle */}
                    <div className="rounded-xl bg-white/[0.04] px-3">
                      <IosSwitchRow
                        label="افکت متحرک کارت پلن‌ها"
                        description="در حالت خاموش فقط رنگ ثابت هر پلن نمایش داده می‌شود"
                        checked={Boolean(activeThemeConfig.planEffectsEnabled)}
                        onChange={(next) =>
                          updateThemeConfig({ planEffectsEnabled: next })
                        }
                      />
                    </div>

                    {/* Custom Approval ETA Text */}
                    <div className="space-y-1.5 pt-1">
                      <label className="text-[11px] text-[#A1A1AA] block">
                        زمان تقریبی تایید فیش (نمایش به مشتری در مرحله انتظار)
                      </label>
                      <input
                        type="text"
                        value={reseller.approvalEtaText ?? "زیر ۲ دقیقه"}
                        onChange={(e) =>
                          setReseller({
                            ...reseller,
                            approvalEtaText: e.target.value,
                          })
                        }
                        placeholder="مثلاً زیر ۲۰ دقیقه"
                        className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2 text-xs text-white"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          "زیر ۲ دقیقه",
                          "۱۰ تا ۱۵ دقیقه",
                          "حداکثر ۲۰ دقیقه",
                          "زیر ۱ ساعت",
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              setReseller({ ...reseller, approvalEtaText: preset })
                            }
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold border ${
                              (reseller.approvalEtaText || "زیر ۲ دقیقه") === preset
                                ? "border-white bg-white/15 text-white"
                                : "border-white/10 text-[#A1A1AA]"
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                )}

                {/* Bank Card & Support Links (Telegram & Bale) */}
                {settingsSection === "payment" && (
                <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-[11px] text-[#D4D4D8] leading-relaxed">
                    💡 <strong className="text-white">راهنما:</strong> پول مشتری مستقیم به شماره کارت زیر واریز می‌شود. آیدی پشتیبانی را بگذارید تا مشتری با ۱ کلیک به شما پیام بدهد.
                  </div>
                  <h2 className="text-sm font-extrabold text-white">
                    کارت بانکی و لینک‌های پشتیبانی
                  </h2>
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#A1A1AA]">شماره کارت</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={reseller.cardNumber}
                        onChange={(e) =>
                          setReseller({ ...reseller, cardNumber: e.target.value })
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
                        value={reseller.cardHolder}
                        onChange={(e) =>
                          setReseller({ ...reseller, cardHolder: e.target.value })
                        }
                        className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#A1A1AA]">
                          لینک پشتیبانی تلگرام
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={reseller.telegramSupportUrl || ""}
                          onChange={(e) =>
                            setReseller({
                              ...reseller,
                              telegramSupportUrl: e.target.value,
                            })
                          }
                          placeholder="https://t.me/username"
                          className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#A1A1AA]">
                          لینک پشتیبانی بله
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={reseller.baleSupportUrl || ""}
                          onChange={(e) =>
                            setReseller({
                              ...reseller,
                              baleSupportUrl: e.target.value,
                            })
                          }
                          placeholder="https://ble.ir/username"
                          className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                )}

                {/* Reseller's Own Telegram Bot for Instant Order Approvals */}
                {settingsSection === "payment" && (
                <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-white">
                      ربات تلگرام اختصاصی شما (تایید فیش از تلگرام)
                    </h2>
                  </div>
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    ۱) در تلگرام <span dir="ltr" className="text-white font-bold">@BotFather</span> را باز کرده و با <span dir="ltr" className="text-white">/newbot</span> ربات بسازید و توکنش را پایین بگذارید. ۲) آیدی عددی خودتان را از <span dir="ltr" className="text-white font-bold">@userinfobot</span> بگیرید تا فیش‌ها با دکمه تایید/رد به تلگرام شما بیاید.
                  </p>
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      dir="ltr"
                      value={reseller.telegramBotToken || ""}
                      onChange={(e) =>
                        setReseller({
                          ...reseller,
                          telegramBotToken: e.target.value,
                        })
                      }
                      placeholder="Bot Token (123456:ABC-DEF...)"
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={reseller.telegramChatId || ""}
                      onChange={(e) =>
                        setReseller({
                          ...reseller,
                          telegramChatId: e.target.value,
                        })
                      }
                      placeholder="Chat IDs / Group ID (e.g. -100123456 or 5215123018, 987654321)"
                      className="w-full rounded-xl bg-black/70 border border-white/15 px-3 py-2.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={testingBot}
                      onClick={handleTestTelegramBot}
                      className="liquid-glass-btn liquid-glass-rim w-full py-2.5 text-xs font-bold text-white flex items-center justify-center gap-2"
                    >
                      {testingBot ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>تست و اتصال خودکار وب‌هوک ربات</span>
                    </button>
                  </div>
                </div>
                )}

                {/* Retail Plans Editor + Trial Toggle */}
                {settingsSection === "plans" && (
                <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-[11px] text-[#D4D4D8] leading-relaxed">
                    💡 <strong className="text-white">راهنما:</strong> هر قیمتی بالاتر از «کف عمده» بگذارید، مابه‌تفاوتش سود خالص شماست! می‌توانید برای هر پلن تا ۲ تگ و افکت رنگی انتخاب کنید.
                  </div>
                  <h2 className="text-sm font-extrabold text-white">
                    پلن‌ها و قیمت فروش شما
                  </h2>

                  <div className="rounded-2xl bg-white/[0.03] px-3.5">
                    <IosSwitchRow
                      label="تست رایگان ۲۴ ساعته"
                      description="نمایش دکمه تست در فروشگاه اختصاصی شما"
                      checked={reseller.trialEnabled}
                      onChange={(next) =>
                        setReseller({ ...reseller, trialEnabled: next })
                      }
                    />
                  </div>

                  {reseller.retailPlans.map((plan, idx) => {
                    const minWholesale = computePlanWholesale(
                      plan,
                      reseller.wholesalePrices
                    );
                    return (
                      <div
                        key={plan.id}
                        className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-xs font-extrabold text-white truncate block">
                              {plan.name}
                            </span>
                            <span className="text-[10px] text-[#A1A1AA] tabular-nums block">
                              کف عمده: {formatToman(minWholesale)} تومان •{" "}
                              <span className="text-emerald-400 font-bold">
                                سود شما: {formatToman(Math.max(0, plan.monthlyPrice - minWholesale))} تومان
                              </span>
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const next = reseller.retailPlans.map((p, i) =>
                                  i === idx
                                    ? {
                                        ...p,
                                        popular: !p.popular,
                                        badgeText: p.badgeText || "محبوب‌ترین",
                                      }
                                    : p
                                );
                                setReseller({ ...reseller, retailPlans: next });
                              }}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                                plan.popular
                                  ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                                  : "border-white/15 text-[#A1A1AA]"
                              }`}
                            >
                              {plan.popular
                                ? plan.badgeText || "محبوب‌ترین"
                                : "+ تگ ویژه"}
                            </button>
                            <IosSwitchRow
                              label=""
                              checked={plan.enabled}
                              onChange={(nextEnabled) => {
                                const next = reseller.retailPlans.map((p, i) =>
                                  i === idx ? { ...p, enabled: nextEnabled } : p
                                );
                                setReseller({ ...reseller, retailPlans: next });
                              }}
                            />
                            {reseller.retailPlans.length > 1 && (
                              <button
                                type="button"
                                aria-label={`حذف پلن ${plan.name}`}
                                onClick={() => setConfirmDeletePlanIdx(idx)}
                                className="liquid-glass-btn liquid-glass-rim !bg-red-600/15 border border-red-500/35 text-red-300 h-7 w-7 flex items-center justify-center hover:!bg-red-600/25"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {plan.popular && (
                          <div className="space-y-1.5 pt-1">
                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                aria-label={`تگ اول ${plan.name}`}
                                value={plan.badgeText ?? "محبوب‌ترین"}
                                onChange={(e) => {
                                  const next = reseller.retailPlans.map((p, i) =>
                                    i === idx ? { ...p, badgeText: e.target.value } : p
                                  );
                                  setReseller({ ...reseller, retailPlans: next });
                                }}
                                placeholder="تگ اول…"
                                className="w-full rounded-xl bg-black/70 border border-white/15 px-2.5 py-1.5 text-[11px] text-white"
                              />
                              <input
                                type="text"
                                aria-label={`تگ دوم ${plan.name}`}
                                value={plan.secondaryBadgeText ?? ""}
                                onChange={(e) => {
                                  const next = reseller.retailPlans.map((p, i) =>
                                    i === idx
                                      ? { ...p, secondaryBadgeText: e.target.value }
                                      : p
                                  );
                                  setReseller({ ...reseller, retailPlans: next });
                                }}
                                placeholder="تگ دوم (اختیاری)…"
                                className="w-full rounded-xl bg-black/70 border border-white/15 px-2.5 py-1.5 text-[11px] text-white"
                              />
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {PLAN_BADGE_PRESETS.map((tag) => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => {
                                    const next = reseller.retailPlans.map((p, i) =>
                                      i === idx
                                        ? !p.badgeText || p.badgeText === tag
                                          ? { ...p, badgeText: tag }
                                          : { ...p, secondaryBadgeText: tag }
                                        : p
                                    );
                                    setReseller({ ...reseller, retailPlans: next });
                                  }}
                                  className="rounded-full px-2 py-0.5 text-[9px] font-bold border border-white/15 text-[#D4D4D8]"
                                >
                                  {tag}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {CARD_EFFECT_OPTIONS.map((eff) => {
                            const active = (plan.cardEffect ?? "auto") === eff.id;
                            return (
                              <button
                                key={eff.id}
                                type="button"
                                onClick={() => {
                                  const next = reseller.retailPlans.map((p, i) =>
                                    i === idx
                                      ? { ...p, cardEffect: eff.id as PlanCardEffect }
                                      : p
                                  );
                                  setReseller({ ...reseller, retailPlans: next });
                                }}
                                className={`rounded-full px-2 py-0.5 text-[9px] font-bold border inline-flex items-center gap-1 ${
                                  active
                                    ? "border-white bg-white/15 text-white"
                                    : "border-white/10 text-[#A1A1AA]"
                                }`}
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: eff.dot }}
                                />
                                <span>{eff.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <label className="text-[10px] text-[#A1A1AA] block">نام پلن</label>
                            <input
                              type="text"
                              aria-label={`نام پلن ${plan.name}`}
                              value={plan.name}
                              onChange={(e) => {
                                const next = reseller.retailPlans.map((p, i) =>
                                  i === idx ? { ...p, name: e.target.value } : p
                                );
                                setReseller({ ...reseller, retailPlans: next });
                              }}
                              placeholder="نام پلن…"
                              className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-2.5 py-2 text-xs text-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-[#A1A1AA] block">قیمت ماهانه (تومان)</label>
                            <input
                              type="number"
                              inputMode="numeric"
                              aria-label={`قیمت ماهانه ${plan.name}`}
                              dir="ltr"
                              value={plan.monthlyPrice}
                              onChange={(e) => {
                                const next = reseller.retailPlans.map((p, i) =>
                                  i === idx
                                    ? { ...p, monthlyPrice: Number(e.target.value) || 0 }
                                    : p
                                );
                                setReseller({ ...reseller, retailPlans: next });
                              }}
                              placeholder="قیمت ماهانه…"
                              className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-2.5 py-2 text-xs text-white tabular-nums"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-[#A1A1AA] block">حجم (GB، ۰=بینهایت)</label>
                            <input
                              type="number"
                              inputMode="numeric"
                              aria-label={`حجم عددی ${plan.name}`}
                              dir="ltr"
                              value={plan.dataLimitGB}
                              onChange={(e) => {
                                const gb = Math.max(0, Number(e.target.value) || 0);
                                const autoLabel =
                                  gb === 0 ? "بینهایت" : `${toPersianDigits(gb)} گیگابایت`;
                                const next = reseller.retailPlans.map((p, i) =>
                                  i === idx
                                    ? { ...p, dataLimitGB: gb, trafficLabel: autoLabel }
                                    : p
                                );
                                setReseller({ ...reseller, retailPlans: next });
                              }}
                              className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-2.5 py-2 text-xs text-white tabular-nums"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-[#A1A1AA] block">کاربر همزمان</label>
                            <input
                              type="number"
                              inputMode="numeric"
                              aria-label={`تعداد کاربر ${plan.name}`}
                              dir="ltr"
                              value={plan.devices}
                              onChange={(e) => {
                                const next = reseller.retailPlans.map((p, i) =>
                                  i === idx
                                    ? { ...p, devices: Math.max(1, Number(e.target.value) || 1) }
                                    : p
                                );
                                setReseller({ ...reseller, retailPlans: next });
                              }}
                              className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-2.5 py-2 text-xs text-white tabular-nums"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            aria-label={`عنوان حجم ${plan.name}`}
                            value={plan.trafficLabel}
                            onChange={(e) => {
                              const next = reseller.retailPlans.map((p, i) =>
                                i === idx ? { ...p, trafficLabel: e.target.value } : p
                              );
                              setReseller({ ...reseller, retailPlans: next });
                            }}
                            placeholder="برچسب حجم (مثلاً ۲۰ گیگابایت)…"
                            className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-2.5 py-2 text-xs text-white"
                          />
                          <input
                            type="text"
                            aria-label={`توضیح کوتاه ${plan.name}`}
                            value={plan.subtitle}
                            onChange={(e) => {
                              const next = reseller.retailPlans.map((p, i) =>
                                i === idx ? { ...p, subtitle: e.target.value } : p
                              );
                              setReseller({ ...reseller, retailPlans: next });
                            }}
                            placeholder="توضیح کوتاه…"
                            className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-2.5 py-2 text-xs text-white"
                          />
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      const newPlan: ManagedPlan = {
                        id: `custom_${Date.now().toString(36)}`,
                        name: "بسته ۲۰ گیگی",
                        trafficLabel: "۲۰ گیگابایت",
                        subtitle: "۱ کاربر همزمان • اقتصادی",
                        devices: 1,
                        monthlyPrice: 149000,
                        popular: false,
                        enabled: true,
                        dataLimitGB: 20,
                        features: ["تحویل آنی"],
                      };
                      setReseller({
                        ...reseller,
                        retailPlans: [...reseller.retailPlans, newPlan],
                      });
                    }}
                    className="liquid-glass-btn liquid-glass-rim w-full py-3 text-xs font-extrabold text-white flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>افزودن پلن دلخواه (مثلاً ۲۰ گیگی)</span>
                  </button>
                </div>
                )}

                {/* Live Mobile Preview — contrast-safe across Dark & Pearl themes */}
                {settingsSection === "brand" && (
                <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
                  <p className="text-xs font-bold text-[#A1A1AA]">
                    پیش‌نمایش زنده فروشگاه شما (/s/{reseller.slug})
                  </p>
                  <div
                    className="rounded-3xl border border-white/15 p-4 space-y-3"
                    style={{
                      backgroundColor: previewTheme.surface.bg,
                      color: previewTheme.surface.textPrimary,
                      backgroundImage: `radial-gradient(80% 50% at 50% 0%, ${previewTheme.glowRgba} 0%, transparent 100%)`,
                    }}
                  >
                    <div
                      className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between"
                      style={
                        previewTheme.surface.isLight
                          ? { background: "rgba(255,255,255,0.85)", color: "#09090B" }
                          : undefined
                      }
                    >
                      {reseller.logoDataUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={reseller.logoDataUrl}
                          alt={reseller.brandName}
                          width={90}
                          height={20}
                          className="h-5 w-auto max-w-[90px] object-contain"
                        />
                      ) : (
                        <span
                          className="text-xs font-extrabold"
                          style={{ color: previewTheme.surface.textPrimary }}
                        >
                          {reseller.brandName}
                        </span>
                      )}
                      <div
                        className="flex items-center gap-1 text-[10px]"
                        style={{ color: previewTheme.surface.textSecondary }}
                      >
                        {reseller.telegramSupportUrl && <span>تلگرام</span>}
                        {reseller.baleSupportUrl && <span>• بله</span>}
                      </div>
                    </div>
                    <div
                      className={
                        previewTheme.layoutTemplate === "compact"
                          ? "space-y-1.5"
                          : "space-y-2"
                      }
                    >
                      {previewTheme.layoutTemplate === "centered-hero" && (
                        <div className="flex flex-col items-center text-center py-1 gap-1">
                          {reseller.logoDataUrl && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={reseller.logoDataUrl}
                              alt="preview"
                              className="h-10 w-auto object-contain"
                            />
                          )}
                          <span
                            className="text-xs font-extrabold"
                            style={{ color: previewTheme.surface.textPrimary }}
                          >
                            {reseller.brandName}
                          </span>
                        </div>
                      )}
                      {reseller.retailPlans
                        .filter((p) => p.enabled !== false)
                        .slice(0, 2)
                        .map((p) => (
                          <div
                            key={p.id}
                            style={{
                              borderRadius: previewTheme.radiusCard,
                              backgroundColor: previewTheme.surface.cardBg,
                              border: `1px solid ${previewTheme.surface.borderColor}`,
                            }}
                            className="px-3 py-2.5 flex items-center justify-between"
                          >
                            <span
                              className="text-xs font-bold"
                              style={{ color: previewTheme.surface.textPrimary }}
                            >
                              {p.name}
                            </span>
                            <span
                              className="text-xs font-extrabold tabular-nums"
                              style={{ color: previewTheme.surface.textPrimary }}
                            >
                              {formatToman(p.monthlyPrice)} تومان
                            </span>
                          </div>
                        ))}
                    </div>
                    <div
                      className="py-2.5 text-center text-xs font-extrabold"
                      style={{
                        borderRadius: previewTheme.radiusPill,
                        backgroundColor: previewTheme.primaryBg,
                        color: previewTheme.primaryText,
                      }}
                    >
                      ادامه و پرداخت
                    </div>
                  </div>
                </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Thumb-Zone Floating Bottom Save Bar in Settings Tab */}
      {tab === "settings" && reseller && (
        <div className="fixed bottom-0 inset-x-0 z-40 mx-auto max-w-[460px] px-4 pb-safe pt-2 pointer-events-none">
          <div className="liquid-glass-bottom-bar liquid-glass-rim pointer-events-auto p-3">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveSettings}
              style={{
                background: previewTheme.primaryBg,
                color: previewTheme.primaryText,
              }}
              className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>در حال ذخیره…</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>ذخیره کل تغییرات فروشگاه</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Reject Reason iOS Bottom Sheet */}
      <BottomSheet
        open={Boolean(rejectTargetOrder)}
        onClose={() => setRejectTargetOrder(null)}
        title="رد سفارش و ارسال دلیل"
        subtitle={
          rejectTargetOrder
            ? `کد پیگیری ${toPersianDigits(rejectTargetOrder.orderCode)}`
            : undefined
        }
      >
        {rejectTargetOrder && (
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
                  onClick={() => setRejectReason(preset)}
                  className="liquid-glass-btn liquid-glass-rim px-3 py-1.5 text-xs font-bold text-white"
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              aria-label="دلیل رد سفارش"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="دلیل رد سفارش…"
              className="w-full rounded-2xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none px-4 py-3 text-xs text-white"
            />
            <button
              type="button"
              disabled={actionBusy === rejectTargetOrder.id}
              onClick={() =>
                handleOrderAction(rejectTargetOrder.id, "reject", rejectReason)
              }
              className="w-full rounded-[18px] bg-red-600 py-3.5 text-sm font-extrabold text-white shadow-[0_6px_20px_rgba(220,38,38,0.35)] active:scale-[0.97] transition-transform duration-150"
            >
              تایید و رد سفارش
            </button>
          </div>
        )}
      </BottomSheet>

      <ConfirmSheet
        open={confirmDeletePlanIdx !== null}
        onClose={() => setConfirmDeletePlanIdx(null)}
        title="حذف پلن"
        description={
          confirmDeletePlanIdx !== null &&
          reseller?.retailPlans[confirmDeletePlanIdx]
            ? `آیا مطمئن هستید که پلن «${reseller.retailPlans[confirmDeletePlanIdx].name}» حذف شود؟`
            : "آیا مطمئن هستید؟"
        }
        confirmLabel="بله، حذف شود"
        onConfirm={() => {
          if (confirmDeletePlanIdx !== null && reseller) {
            setReseller({
              ...reseller,
              retailPlans: reseller.retailPlans.filter(
                (_, i) => i !== confirmDeletePlanIdx
              ),
            });
          }
          setConfirmDeletePlanIdx(null);
        }}
      />

      {reseller && (
        <ResellerOnboardingWizard
          open={showWizard}
          reseller={reseller}
          onChange={(patch) => setReseller({ ...reseller, ...patch })}
          onSaveStep={handleSaveSettings}
          onTestBot={handleTestTelegramBot}
          testingBot={testingBot}
          onComplete={() => {
            if (typeof window !== "undefined") {
              localStorage.setItem(`pn_reseller_tour_done_${reseller.id}`, "1");
              const url = `${window.location.origin}/s/${reseller.slug}`;
              navigator.clipboard?.writeText(url);
            }
            setShowWizard(false);
            showToast("فروشگاه شما آماده فروش شد و لینک فروشگاه کپی شد");
          }}
          onDismiss={() => {
            if (typeof window !== "undefined") {
              localStorage.setItem(`pn_reseller_tour_done_${reseller.id}`, "1");
            }
            setShowWizard(false);
          }}
        />
      )}
    </div>
  );
}
