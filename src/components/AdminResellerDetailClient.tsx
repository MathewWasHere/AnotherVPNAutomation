"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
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
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link
              href="/admin/resellers"
              className="liquid-glass-btn liquid-glass-rim h-8 w-8 flex items-center justify-center text-white"
            >
              <ArrowRight className="h-4 w-4" />
            </Link>
            <span className="text-sm font-extrabold text-white">
              {data?.reseller.brandName || "جزئیات نماینده"}
            </span>
          </div>
          {data && (
            <span dir="ltr" className="text-xs text-[#A1A1AA]">
              /s/{data.reseller.slug}
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 pt-5 pb-16 space-y-4">
        {loading ? (
          <div className="liquid-glass-bar liquid-glass-rim p-8 flex justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-white" />
          </div>
        ) : !data ? (
          <div className="liquid-glass-bar liquid-glass-rim p-6 text-center text-xs text-[#A1A1AA]">
            دسترسی یافت نشد یا نماینده وجود ندارد.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="liquid-glass-bar liquid-glass-rim p-3 text-center">
                <p className="text-[10px] text-[#A1A1AA]">کیف پول</p>
                <p className="text-xs font-extrabold text-white tabular-nums mt-1">
                  {formatToman(data.reseller.walletBalance)}
                </p>
              </div>
              <div className="liquid-glass-bar liquid-glass-rim p-3 text-center">
                <p className="text-[10px] text-[#A1A1AA]">فروش کل</p>
                <p className="text-xs font-extrabold text-white tabular-nums mt-1">
                  {formatToman(data.totals.totalRetailVolume)}
                </p>
              </div>
              <div className="liquid-glass-bar liquid-glass-rim p-3 text-center">
                <p className="text-[10px] text-[#A1A1AA]">درآمد عمده ما</p>
                <p className="text-xs font-extrabold text-white tabular-nums mt-1">
                  {formatToman(data.totals.totalWholesalePaid)}
                </p>
              </div>
            </div>

            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-2.5">
              <h2 className="text-sm font-extrabold text-white">
                تراکنش‌های کیف پول ({toPersianDigits(data.transactions.length)})
              </h2>
              {data.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-white">{tx.note}</p>
                    <p className="text-[10px] text-[#A1A1AA]">
                      {formatRelativeTimeFa(tx.createdAt)}
                    </p>
                  </div>
                  <span dir="ltr" className="font-extrabold text-white tabular-nums">
                    {tx.amount >= 0 ? "+" : ""}
                    {formatToman(tx.amount)}
                  </span>
                </div>
              ))}
            </div>

            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-2.5">
              <h2 className="text-sm font-extrabold text-white">
                سفارش‌ها ({toPersianDigits(data.orders.length)})
              </h2>
              {data.orders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {o.planName} • {o.customerPhone || o.orderCode}
                    </p>
                    <p className="text-[10px] text-[#A1A1AA]">
                      خرده‌فروشی: {formatToman(o.amountToman)} | عمده:{" "}
                      {formatToman(o.wholesaleToman ?? 0)}
                    </p>
                  </div>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white">
                    {o.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-2">
              <h2 className="text-sm font-extrabold text-white">
                مشتریان ({toPersianDigits(data.customers.length)})
              </h2>
              {data.customers.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between text-xs"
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
          </>
        )}
      </main>
    </>
  );
}
