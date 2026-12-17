"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Plus,
  Wallet,
  ExternalLink,
  Loader2,
  PauseCircle,
  PlayCircle,
  Eye,
  Copy,
  Trash2,
  RotateCcw,
  Search,
} from "lucide-react";
import { formatToman, toPersianDigits } from "@/lib/format";
import { DEFAULT_WHOLESALE_PRICES } from "@/lib/plans";
import { Toast } from "./Toast";
import { BottomSheet } from "./BottomSheet";
import { ConfirmSheet } from "./AppleUiPrimitives";

interface AdminResellerRow {
  id: string;
  slug: string;
  username: string;
  brandName: string;
  walletBalance: number;
  isActive: boolean;
  stats: {
    ordersCount: number;
    pendingCount: number;
    totalRetail: number;
    totalWholesale: number;
  };
}

export function AdminResellersClient() {
  const [adminPassword, setAdminPassword] = useState<string | null>(null);
  const [resellers, setResellers] = useState<AdminResellerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    brandName: "",
    slug: "",
    username: "",
    password: "",
    initialWallet: "1000000",
    wholesaleTak: String(DEFAULT_WHOLESALE_PRICES["plus-unlimited"]),
    wholesaleDo: String(DEFAULT_WHOLESALE_PRICES["pro-unlimited"]),
    wholesaleSe: String(DEFAULT_WHOLESALE_PRICES["ultra-unlimited"]),
  });
  const [creating, setCreating] = useState(false);

  // Topup modal
  const [topupTarget, setTopupTarget] = useState<AdminResellerRow | null>(null);
  const [topupAmount, setTopupAmount] = useState("1000000");
  const [topupNote, setTopupNote] = useState("شارژ کیف پول");
  const [toppingUp, setToppingUp] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<AdminResellerRow | null>(null);
  const [togglingSuspend, setTogglingSuspend] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminResellerRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [resetHistoryTarget, setResetHistoryTarget] = useState<AdminResellerRow | null>(null);
  const [resettingHistory, setResettingHistory] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 2400);
  }, []);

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
    showToast(label);
  };

  const handleDeleteReseller = async (r: AdminResellerRow) => {
    if (!adminPassword || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/resellers/${r.id}`, {
        method: "DELETE",
        headers: { "x-admin-password": adminPassword },
      });
      if (!res.ok) {
        showToast("خطا در حذف نماینده");
        return;
      }
      setDeleteTarget(null);
      showToast(`نماینده «${r.brandName}» حذف شد ✓`);
      await loadResellers(adminPassword);
    } finally {
      setDeleting(false);
    }
  };

  const handleResetResellerHistory = async (r: AdminResellerRow) => {
    if (!adminPassword || resettingHistory) return;
    setResettingHistory(true);
    try {
      const res = await fetch(
        `/api/orders?resellerId=${encodeURIComponent(r.id)}`,
        {
          method: "DELETE",
          headers: { "x-admin-password": adminPassword },
        }
      );
      if (!res.ok) {
        showToast("خطا در ریست تاریخچه نماینده");
        return;
      }
      setResetHistoryTarget(null);
      showToast(`تاریخچه سفارش‌ها و تراکنش‌های «${r.brandName}» ریست شد`);
      await loadResellers(adminPassword);
    } finally {
      setResettingHistory(false);
    }
  };

  const filteredResellers = resellers.filter((r) => {
    if (statusFilter === "active" && !r.isActive) return false;
    if (statusFilter === "suspended" && r.isActive) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.brandName.toLowerCase().includes(q) ||
      r.slug.toLowerCase().includes(q) ||
      r.username.toLowerCase().includes(q)
    );
  });

  const totalRetailAll = resellers.reduce((s, r) => s + r.stats.totalRetail, 0);
  const totalWholesaleAll = resellers.reduce((s, r) => s + r.stats.totalWholesale, 0);
  const totalWalletAll = resellers.reduce((s, r) => s + r.walletBalance, 0);

  useEffect(() => {
    setAdminPassword(sessionStorage.getItem("anotherthing_admin_pw"));
  }, []);

  const loadResellers = useCallback(async (pw: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/resellers", {
        cache: "no-store",
        headers: { "x-admin-password": pw },
      });
      if (res.ok) {
        const d = (await res.json()) as { resellers?: AdminResellerRow[] };
        if (d.resellers) setResellers(d.resellers);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (adminPassword) loadResellers(adminPassword);
  }, [adminPassword, loadResellers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPassword || creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin/resellers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": adminPassword,
        },
        body: JSON.stringify({
          brandName: form.brandName,
          slug: form.slug,
          username: form.username,
          password: form.password,
          initialWallet: Number(form.initialWallet || 0),
          wholesalePrices: {
            "plus-unlimited": Number(form.wholesaleTak || 250000),
            "pro-unlimited": Number(form.wholesaleDo || 290000),
            "ultra-unlimited": Number(form.wholesaleSe || 390000),
            "tak-unlimited": Number(form.wholesaleTak || 250000),
            "do-unlimited": Number(form.wholesaleDo || 290000),
            "se-unlimited": Number(form.wholesaleSe || 390000),
          },
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "خطا در ساخت نماینده");
        return;
      }
      setShowCreate(false);
      showToast("نماینده جدید ساخته شد ✓");
      await loadResellers(adminPassword);
    } finally {
      setCreating(false);
    }
  };

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPassword || !topupTarget || toppingUp) return;
    setToppingUp(true);
    try {
      const res = await fetch(`/api/admin/resellers/${topupTarget.id}/topup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": adminPassword,
        },
        body: JSON.stringify({
          amount: Number(topupAmount || 0),
          note: topupNote,
        }),
      });
      if (!res.ok) {
        showToast("خطا در شارژ کیف پول");
        return;
      }
      setTopupTarget(null);
      showToast("کیف پول نماینده شارژ شد ✓");
      await loadResellers(adminPassword);
    } finally {
      setToppingUp(false);
    }
  };

  const toggleSuspend = async (r: AdminResellerRow) => {
    if (!adminPassword || togglingSuspend) return;
    setTogglingSuspend(true);
    try {
      const res = await fetch(`/api/admin/resellers/${r.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": adminPassword,
        },
        body: JSON.stringify({ isActive: !r.isActive }),
      });
      if (res.ok) {
        showToast(r.isActive ? "نماینده مسدود شد" : "نماینده فعال شد ✓");
        await loadResellers(adminPassword);
      }
    } finally {
      setTogglingSuspend(false);
      setSuspendTarget(null);
    }
  };

  if (!adminPassword) {
    return (
      <>
        <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
          <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between">
            <Link
              href="/admin/orders"
              aria-label="بازگشت به پنل مدیریت"
              className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>مدیریت</span>
            </Link>
            <span className="text-xs font-extrabold text-[#A1A1AA] px-2">
              نمایندگان
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-5 pb-16">
          <div className="liquid-glass-bar liquid-glass-rim p-6 text-center space-y-3 w-full max-w-[340px]">
            <p className="text-sm font-bold text-white">
              ابتدا وارد پنل مدیریت شوید
            </p>
            <Link
              href="/admin/orders"
              className="liquid-cta-primary inline-flex w-full items-center justify-center py-3 text-xs font-extrabold"
            >
              ورود به مدیریت
            </Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Toast message={toast} />

      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/admin/orders"
              aria-label="بازگشت به سفارش‌ها"
              className="liquid-glass-btn liquid-glass-rim h-8 w-8 shrink-0 flex items-center justify-center text-white"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <span className="text-sm font-extrabold text-white truncate">
              مدیریت نمایندگان
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="liquid-cta-primary shrink-0 px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>نماینده جدید</span>
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 pt-4 pb-20 space-y-3.5">
        {!loading && resellers.length > 0 && (
          <div className="space-y-2.5">
            {/* Summary KPI Strip */}
            <div className="liquid-glass-bar liquid-glass-rim grid grid-cols-3 divide-x divide-x-reverse divide-white/[0.08] py-3 text-center">
              <div className="px-1">
                <p className="text-[10px] text-[#A1A1AA]">نمایندگان</p>
                <p className="text-sm font-extrabold text-white tabular-nums mt-0.5">
                  {toPersianDigits(resellers.length)}
                </p>
              </div>
              <div className="px-1">
                <p className="text-[10px] text-[#A1A1AA]">سهم عمده کل</p>
                <p className="text-xs font-extrabold text-emerald-400 tabular-nums mt-1 truncate">
                  {formatToman(totalWholesaleAll)}
                </p>
              </div>
              <div className="px-1">
                <p className="text-[10px] text-[#A1A1AA]">جمع کیف پول</p>
                <p className="text-xs font-extrabold text-white tabular-nums mt-1 truncate">
                  {formatToman(totalWalletAll)}
                </p>
              </div>
            </div>

            {/* Search & Status Filter */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="h-3.5 w-3.5 text-[#A1A1AA] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجوی نماینده، اسلاگ یا یوزرنیم…"
                  className="w-full rounded-2xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none pr-8 pl-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {(
                  [
                    { id: "all", label: "همه" },
                    { id: "active", label: "فعال" },
                    { id: "suspended", label: "مسدود" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`rounded-xl px-2.5 py-2 text-[11px] font-bold border transition-colors ${
                      statusFilter === f.id
                        ? "border-white bg-white/15 text-white"
                        : "border-white/10 text-[#A1A1AA]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {totalRetailAll > 0 && (
              <p className="text-[10px] text-[#A1A1AA] px-1 tabular-nums">
                مجموع فروش خرد همه نمایندگان: {formatToman(totalRetailAll)} تومان
              </p>
            )}
          </div>
        )}

        {loading ? (
          <div className="space-y-3.5">
            {[0, 1].map((idx) => (
              <div key={idx} className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-1.5">
                    <div className="h-4 w-28 rounded-lg skeleton-shimmer" />
                    <div className="h-3 w-20 rounded-lg skeleton-shimmer" />
                  </div>
                  <div className="h-5 w-20 rounded-lg skeleton-shimmer" />
                </div>
                <div className="h-12 w-full rounded-2xl skeleton-shimmer" />
                <div className="h-9 w-full rounded-xl skeleton-shimmer" />
              </div>
            ))}
          </div>
        ) : filteredResellers.length === 0 ? (
          <div className="liquid-glass-bar liquid-glass-rim p-8 text-center text-xs text-[#A1A1AA]">
            {resellers.length === 0
              ? "هنوز نماینده‌ای ثبت نشده است."
              : "نماینده‌ای با این فیلتر یافت نشد."}
          </div>
        ) : (
          filteredResellers.map((r) => (
            <div
              key={r.id}
              className="liquid-glass-bar liquid-glass-rim p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-extrabold text-white truncate">
                      {r.brandName}
                    </h2>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                        r.isActive
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                          : "bg-red-600/20 text-red-300 border-red-500/40"
                      }`}
                    >
                      {r.isActive ? "فعال" : "مسدود"}
                    </span>
                  </div>
                  <p dir="ltr" className="text-xs text-[#A1A1AA] text-right mt-0.5 truncate">
                    /s/{r.slug} • @{r.username}
                  </p>
                </div>
                <div className="text-left tabular-nums shrink-0">
                  <p className="text-[10px] text-[#A1A1AA]">کیف پول</p>
                  <p className="text-sm font-extrabold text-white">
                    {formatToman(r.walletBalance)} تومان
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-x-reverse divide-white/[0.08] text-center rounded-2xl bg-white/[0.03] py-2.5 text-[11px]">
                <div className="px-1">
                  <p className="text-[#A1A1AA]">سفارش‌ها</p>
                  <p className="font-extrabold text-white tabular-nums mt-0.5">
                    {toPersianDigits(r.stats.ordersCount)}
                  </p>
                </div>
                <div className="px-1">
                  <p className="text-[#A1A1AA]">فروش کل</p>
                  <p className="font-extrabold text-white tabular-nums mt-0.5">
                    {formatToman(r.stats.totalRetail)}
                  </p>
                </div>
                <div className="px-1">
                  <p className="text-[#A1A1AA]">سهم عمده ما</p>
                  <p className="font-extrabold text-white tabular-nums mt-0.5">
                    {formatToman(r.stats.totalWholesale)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTopupTarget(r);
                    setTopupAmount("1000000");
                  }}
                  className="liquid-cta-primary py-2.5 text-[11px] font-extrabold flex items-center justify-center gap-1"
                >
                  <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>شارژ</span>
                </button>
                <Link
                  href={`/admin/resellers/${r.id}`}
                  className="liquid-glass-btn liquid-glass-rim py-2.5 text-[11px] font-bold text-white flex items-center justify-center gap-1"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>جزئیات</span>
                </Link>
                <Link
                  href={`/s/${r.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="liquid-glass-btn liquid-glass-rim py-2.5 text-[11px] font-bold text-white flex items-center justify-center gap-1"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>فروشگاه</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    if (r.isActive) {
                      setSuspendTarget(r);
                    } else {
                      toggleSuspend(r);
                    }
                  }}
                  className={`py-2.5 text-[11px] font-bold flex items-center justify-center gap-1 rounded-[18px] border active:scale-[0.97] transition-[transform,background-color] duration-150 ${
                    r.isActive
                      ? "bg-red-600/15 border-red-500/35 text-red-300"
                      : "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                  }`}
                >
                  {r.isActive ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>مسدود</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>فعال</span>
                    </>
                  )}
                </button>
              </div>

              {/* Copy Panel Link, Storefront Link, Reset History & Delete Reseller */}
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      typeof window !== "undefined"
                        ? `${window.location.origin}/reseller/login`
                        : "/reseller/login";
                    copyText(url, "لینک پنل نماینده کپی شد ✓");
                  }}
                  className="liquid-glass-btn liquid-glass-rim py-2 px-2 text-[11px] font-bold text-white flex items-center justify-center gap-1"
                >
                  <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">کپی لینک پنل</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      typeof window !== "undefined"
                        ? `${window.location.origin}/s/${r.slug}`
                        : `/s/${r.slug}`;
                    copyText(url, "لینک فروشگاه نماینده کپی شد ✓");
                  }}
                  className="liquid-glass-btn liquid-glass-rim py-2 px-2 text-[11px] font-bold text-white flex items-center justify-center gap-1"
                >
                  <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">کپی فروشگاه</span>
                </button>
                <button
                  type="button"
                  onClick={() => setResetHistoryTarget(r)}
                  className="liquid-glass-btn liquid-glass-rim py-2 px-2 text-[11px] font-bold text-amber-300 flex items-center justify-center gap-1"
                >
                  <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>ریست تاریخچه</span>
                </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(r)}
                    className="liquid-glass-btn liquid-glass-rim !bg-red-600/15 border border-red-500/35 text-red-300 py-2 px-2 text-[11px] font-bold flex items-center justify-center gap-1 hover:!bg-red-600/25"
                  >
                  <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>حذف نماینده</span>
                </button>
              </div>
            </div>
          ))
        )}
      </main>

      {/* Reset Reseller History Confirmation Sheet */}
      <ConfirmSheet
        open={Boolean(resetHistoryTarget)}
        onClose={() => setResetHistoryTarget(null)}
        loading={resettingHistory}
        title={
          resetHistoryTarget
            ? `ریست تاریخچه ${resetHistoryTarget.brandName}`
            : "ریست تاریخچه نماینده"
        }
        description="تمام سفارش‌ها و تراکنش‌های کیف پول این نماینده پاک می‌شوند (خود نماینده و موجودی فعلی کیف پول دست‌نخورده باقی می‌مانند)."
        confirmLabel="بله، تاریخچه ریست شود"
        onConfirm={() => {
          if (resetHistoryTarget) handleResetResellerHistory(resetHistoryTarget);
        }}
      />

      {/* Delete Reseller Confirmation Sheet */}
      <ConfirmSheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        loading={deleting}
        title={deleteTarget ? `حذف ${deleteTarget.brandName}` : "حذف نماینده"}
        description="با حذف نماینده، دسترسی فروشگاه و پنل این نماینده به طور کامل پاک می‌شود. آیا مطمئن هستید؟"
        confirmLabel="بله، حذف کامل شود"
        onConfirm={() => {
          if (deleteTarget) handleDeleteReseller(deleteTarget);
        }}
      />

      {/* Suspend Confirmation Sheet */}
      <ConfirmSheet
        open={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        loading={togglingSuspend}
        title={suspendTarget ? `مسدودسازی ${suspendTarget.brandName}` : "مسدودسازی نماینده"}
        description="با مسدود شدن، فروشگاه و پنل این نماینده موقتاً از دسترس خارج می‌شوند."
        confirmLabel="بله، مسدود شود"
        onConfirm={() => {
          if (suspendTarget) toggleSuspend(suspendTarget);
        }}
      />

      {/* Create Reseller Bottom Sheet */}
      <BottomSheet
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="ساخت نماینده جدید"
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <input
            required
            name="brandName"
            aria-label="نام برند نماینده"
            placeholder="نام برند (مثلاً آریا نت)…"
            value={form.brandName}
            onChange={(e) => setForm({ ...form, brandName: e.target.value })}
            className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              name="slug"
              autoComplete="off"
              spellCheck={false}
              aria-label="اسلاگ اختصاصی"
              dir="ltr"
              placeholder="slug (e.g. reza)…"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
            />
            <input
              required
              name="username"
              autoComplete="off"
              spellCheck={false}
              aria-label="نام کاربری"
              dir="ltr"
              placeholder="username…"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              name="password"
              autoComplete="new-password"
              spellCheck={false}
              aria-label="رمز عبور نماینده"
              dir="ltr"
              type="password"
              placeholder="رمز عبور…"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
            />
            <input
              name="initialWallet"
              inputMode="numeric"
              aria-label="شارژ اولیه به تومان"
              dir="ltr"
              type="number"
              placeholder="شارژ اولیه (تومان)…"
              value={form.initialWallet}
              onChange={(e) =>
                setForm({ ...form, initialWallet: e.target.value })
              }
              className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
            />
          </div>
          <p className="text-[11px] text-[#A1A1AA]">قیمت عمده (۱ / ۲ / ۳ کاربره):</p>
          <div className="grid grid-cols-3 gap-2">
            <input
              dir="ltr"
              type="number"
              inputMode="numeric"
              aria-label="قیمت عمده تک کاربره"
              value={form.wholesaleTak}
              onChange={(e) =>
                setForm({ ...form, wholesaleTak: e.target.value })
              }
              className="w-full rounded-xl bg-black/70 border border-white/15 px-2.5 py-2 text-xs text-white"
            />
            <input
              dir="ltr"
              type="number"
              inputMode="numeric"
              aria-label="قیمت عمده دو کاربره"
              value={form.wholesaleDo}
              onChange={(e) =>
                setForm({ ...form, wholesaleDo: e.target.value })
              }
              className="w-full rounded-xl bg-black/70 border border-white/15 px-2.5 py-2 text-xs text-white"
            />
            <input
              dir="ltr"
              type="number"
              inputMode="numeric"
              aria-label="قیمت عمده سه کاربره"
              value={form.wholesaleSe}
              onChange={(e) =>
                setForm({ ...form, wholesaleSe: e.target.value })
              }
              className="w-full rounded-xl bg-black/70 border border-white/15 px-2.5 py-2 text-xs text-white"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="liquid-cta-primary w-full py-3.5 text-xs font-extrabold flex items-center justify-center"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "ساخت نماینده"}
          </button>
        </form>
      </BottomSheet>

      {/* Wallet Top-up Bottom Sheet */}
      <BottomSheet
        open={Boolean(topupTarget)}
        onClose={() => setTopupTarget(null)}
        title={topupTarget ? `شارژ کیف پول ${topupTarget.brandName}` : "شارژ کیف پول"}
      >
        <form onSubmit={handleTopup} className="space-y-3">
          <input
            type="number"
            name="topupAmount"
            inputMode="numeric"
            aria-label="مبلغ شارژ به تومان"
            dir="ltr"
            required
            value={topupAmount}
            onChange={(e) => setTopupAmount(e.target.value)}
            placeholder="مبلغ به تومان…"
            className="w-full rounded-xl bg-black/70 border border-white/20 focus-visible:border-white focus-visible:outline-none px-3 py-3 text-sm text-white text-center"
          />
          <input
            type="text"
            name="topupNote"
            aria-label="توضیح تراکنش"
            value={topupNote}
            onChange={(e) => setTopupNote(e.target.value)}
            placeholder="توضیح تراکنش…"
            className="w-full rounded-xl bg-black/70 border border-white/15 focus-visible:border-white focus-visible:outline-none px-3 py-2.5 text-xs text-white"
          />
          <button
            type="submit"
            disabled={toppingUp}
            className="liquid-cta-primary w-full py-3.5 text-xs font-extrabold flex items-center justify-center"
          >
            {toppingUp ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "تایید و شارژ آنی"}
          </button>
        </form>
      </BottomSheet>
    </>
  );
}
