"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatRelativeTimeFa, formatToman, toPersianDigits } from "@/lib/format";
import type { VpnOrder } from "@/lib/orders-store";
import type { WalletTransaction } from "@/lib/platform-store";

interface DetailPayload {
  reseller: {
    id: string;
    slug: string;
    brandName: string;
    walletBalance: number;
  };
  orders: VpnOrder[];
  customers: { id: string; phone: string; createdAt: string }[];
  transactions: WalletTransaction[];
  totals: {
    totalRetailVolume: number;
    totalWholesalePaid: number;
    approvedCount: number;
  };
}

export function AdminResellerDetailClient({ id }: { id: string }) {
  const [data, setData] = useState<DetailPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const pw = sessionStorage.getItem("anotherthing_admin_pw");
    if (!pw) {
      setLoading(false);
      return;
    }
    fetch(`/api/admin/resellers/${id}`, {
      cache: "no-store",
      headers: { "x-admin-password": pw },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <>
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/admin/resellers"
              aria-label="بازگشت به لیست نمایندگان"
              className="liquid-glass-btn liquid-glass-rim h-8 w-8 shrink-0 flex items-center justify-center text-white"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <span className="text-sm font-extrabold text-white truncate">
              {data?.reseller.brandName || "جزئیات نماینده"}
            </span>
          </div>
          {data && (
            <span dir="ltr" className="text-xs text-[#A1A1AA] shrink-0 px-2">
              /s/{data.reseller.slug}
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 pt-5 pb-16 space-y-4">
        {loading ? (
          <div className="space-y-4">
            <div className="liquid-glass-bar liquid-glass-rim h-20 w-full skeleton-shimmer" />
            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <div className="h-4 w-32 rounded-lg skeleton-shimmer" />
              <div className="h-12 w-full rounded-xl skeleton-shimmer" />
              <div className="h-12 w-full rounded-xl skeleton-shimmer" />
            </div>
          </div>
        ) : !data ? (
          <div className="liquid-glass-bar liquid-glass-rim p-6 text-center space-y-3">
            <p className="text-xs text-[#A1A1AA]">
              دسترسی یافت نشد یا نماینده وجود ندارد.
            </p>
            <Link
              href="/admin/resellers"
              className="liquid-cta-primary inline-flex px-5 py-2.5 text-xs font-extrabold"
            >
              بازگشت به لیست نمایندگان
            </Link>
          </div>
        ) : (
          <>
            <div className="liquid-glass-bar liquid-glass-rim grid grid-cols-3 divide-x divide-x-reverse divide-white/[0.08] py-3.5 text-center">
              <div className="px-2">
                <p className="text-[11px] text-[#A1A1AA]">کیف پول</p>
                <p className="text-xs font-extrabold text-white tabular-nums mt-1">
                  {formatToman(data.reseller.walletBalance)}
                </p>
              </div>
              <div className="px-2">
                <p className="text-[11px] text-[#A1A1AA]">فروش کل</p>
                <p className="text-xs font-extrabold text-white tabular-nums mt-1">
                  {formatToman(data.totals.totalRetailVolume)}
                </p>
              </div>
              <div className="px-2">
                <p className="text-[11px] text-[#A1A1AA]">درآمد عمده ما</p>
                <p className="text-xs font-extrabold text-white tabular-nums mt-1">
                  {formatToman(data.totals.totalWholesalePaid)}
                </p>
              </div>
            </div>

            <section className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                تراکنش‌های کیف پول ({toPersianDigits(data.transactions.length)})
              </h2>
              {data.transactions.length === 0 ? (
                <p className="text-xs text-[#A1A1AA]">تراکنشی ثبت نشده است.</p>
              ) : (
                <div className="divide-y divide-white/[0.08] rounded-2xl bg-white/[0.03] px-3.5">
                  {data.transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">{tx.note}</p>
                        <p className="text-[10px] text-[#A1A1AA] mt-0.5">
                          {formatRelativeTimeFa(tx.createdAt)}
                        </p>
                      </div>
                      <span
                        dir="ltr"
                        className={`font-extrabold tabular-nums shrink-0 ${
                          tx.amount >= 0 ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {tx.amount >= 0 ? "+" : ""}
                        {formatToman(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                سفارش‌ها ({toPersianDigits(data.orders.length)})
              </h2>
              {data.orders.length === 0 ? (
                <p className="text-xs text-[#A1A1AA]">سفارشی ثبت نشده است.</p>
              ) : (
                <div className="divide-y divide-white/[0.08] rounded-2xl bg-white/[0.03] px-3.5">
                  {data.orders.map((o) => (
                    <div
                      key={o.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">
                          {o.planName} • {o.customerPhone || o.orderCode}
                        </p>
                        <p className="text-[10px] text-[#A1A1AA] tabular-nums mt-0.5">
                          خرده‌فروشی: {formatToman(o.amountToman)} • عمده:{" "}
                          {formatToman(o.wholesaleToman ?? 0)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold shrink-0 border ${
                          o.status === "approved"
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                            : o.status === "pending"
                            ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                            : "bg-red-600/20 text-red-300 border-red-500/40"
                        }`}
                      >
                        {o.status === "approved"
                          ? "تایید شده"
                          : o.status === "pending"
                          ? "در انتظار"
                          : "رد شده"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="liquid-glass-bar liquid-glass-rim p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                مشتریان ({toPersianDigits(data.customers.length)})
              </h2>
              {data.customers.length === 0 ? (
                <p className="text-xs text-[#A1A1AA]">مشتری‌ای ثبت نشده است.</p>
              ) : (
                <div className="divide-y divide-white/[0.08] rounded-2xl bg-white/[0.03] px-3.5">
                  {data.customers.map((c) => (
                    <div
                      key={c.id}
                      className="py-2.5 flex items-center justify-between text-xs"
                    >
                      <span dir="ltr" className="font-bold text-white">
                        {c.phone}
                      </span>
                      <span className="text-[10px] text-[#A1A1AA]">
                        {formatRelativeTimeFa(c.createdAt)}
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
