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
} from "lucide-react";
import { formatToman, toPersianDigits } from "@/lib/format";
import { DEFAULT_WHOLESALE_PRICES } from "@/lib/plans";
import { Toast } from "./Toast";
import { BottomSheet } from "./BottomSheet";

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
    wholesaleTak: String(DEFAULT_WHOLESALE_PRICES["tak-unlimited"]),
    wholesaleDo: String(DEFAULT_WHOLESALE_PRICES["do-unlimited"]),
    wholesaleSe: String(DEFAULT_WHOLESALE_PRICES["se-unlimited"]),
  });
  const [creating, setCreating] = useState(false);

  // Topup modal
  const [topupTarget, setTopupTarget] = useState<AdminResellerRow | null>(null);
  const [topupAmount, setTopupAmount] = useState("1000000");
  const [topupNote, setTopupNote] = useState("شارژ کیف پول");
  const [toppingUp, setToppingUp] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 2400);
  }, []);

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
            "tak-unlimited": Number(form.wholesaleTak || 250000),
            "do-unlimited": Number(form.wholesaleDo || 290000),
            "se-unlimited": Number(form.wholesaleSe || 360000),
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
    if (!adminPassword) return;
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
  };

  if (!adminPassword) {
    return (
      <main className="flex-1 flex items-center justify-center px-5">
        <div className="liquid-glass-bar liquid-glass-rim p-6 text-center space-y-3">
          <p className="text-sm font-bold text-white">
            ابتدا وارد پنل مدیریت شوید
          </p>
          <Link href="/admin/orders" className="liquid-cta-primary inline-block px-5 py-2.5 text-xs font-extrabold">
            ورود به مدیریت
          </Link>
        </div>
      </main>
    );
  }

  return (
    <>
      <Toast message={toast} />

      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link
              href="/admin/orders"
              className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center text-white"
            >
              <ArrowRight className="h-4 w-4" />
            </Link>
            <span className="text-sm font-extrabold text-white">
              مدیریت نمایندگان
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="liquid-cta-primary px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>نماینده جدید</span>
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 pt-5 pb-20 space-y-3.5">
        {loading ? (
          <div className="liquid-glass-bar liquid-glass-rim p-8 flex justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-white" />
          </div>
        ) : (
          resellers.map((r) => (
            <div
              key={r.id}
              className="liquid-glass-bar liquid-glass-rim p-4 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-extrabold text-white">
                      {r.brandName}
                    </h2>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white">
                      {r.isActive ? "فعال" : "مسدود"}
                    </span>
                  </div>
                  <p dir="ltr" className="text-xs text-[#A1A1AA] text-right mt-0.5">
                    /s/{r.slug} • @{r.username}
                  </p>
                </div>
                <div className="text-left tabular-nums">
                  <p className="text-[10px] text-[#A1A1AA]">کیف پول</p>
                  <p className="text-sm font-extrabold text-white">
                    {formatToman(r.walletBalance)} تومان
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center rounded-2xl bg-white/[0.04] p-2.5 text-[11px]">
                <div>
                  <p className="text-[#A1A1AA]">سفارش‌ها</p>
                  <p className="font-extrabold text-white tabular-nums">
                    {toPersianDigits(r.stats.ordersCount)}
                  </p>
                </div>
                <div>
                  <p className="text-[#A1A1AA]">فروش کل</p>
                  <p className="font-extrabold text-white tabular-nums">
                    {formatToman(r.stats.totalRetail)}
                  </p>
                </div>
                <div>
                  <p className="text-[#A1A1AA]">سهم عمده ما</p>
                  <p className="font-extrabold text-white tabular-nums">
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
                  <Wallet className="h-3.5 w-3.5" />
                  <span>شارژ</span>
                </button>
                <Link
                  href={`/admin/resellers/${r.id}`}
                  className="liquid-glass-btn liquid-glass-rim py-2.5 text-[11px] font-bold text-white flex items-center justify-center gap-1"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>جزئیات</span>
                </Link>
                <Link
                  href={`/s/${r.slug}`}
                  target="_blank"
                  className="liquid-glass-btn liquid-glass-rim py-2.5 text-[11px] font-bold text-white flex items-center justify-center gap-1"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>فروشگاه</span>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleSuspend(r)}
                  className="liquid-glass-btn liquid-glass-rim py-2.5 text-[11px] font-bold text-[#A1A1AA] hover:text-white flex items-center justify-center gap-1"
                >
                  {r.isActive ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" />
                      <span>مسدود</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>فعال</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))
        )}
      </main>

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
