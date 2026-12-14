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
} from "lucide-react";
import type { VpnOrder } from "@/lib/orders-store";
import {
  formatRelativeTimeFa,
  formatToman,
  toPersianDigits,
} from "@/lib/format";
import { ReceiptLightbox } from "./ReceiptLightbox";
import { Toast } from "./Toast";

type FilterTab = "pending" | "approved" | "all";
type ActionPhase = "idle" | "loading" | "success" | "rejected";

function AdminSkeletonCard() {
  return (
    <div className="glass-card rounded-2xl p-3.5 space-y-3.5">
      <div className="h-52 w-full rounded-xl skeleton-shimmer" />
      <div className="flex items-center justify-between">
        <div className="h-5 w-32 rounded-lg skeleton-shimmer" />
        <div className="h-5 w-20 rounded-full skeleton-shimmer" />
      </div>
      <div className="h-12 w-full rounded-xl skeleton-shimmer" />
      <div className="h-9 w-full rounded-xl skeleton-shimmer" />
    </div>
  );
}

export function AdminOrdersClient() {
  const [orders, setOrders] = useState<VpnOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterTab>("pending");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [actionState, setActionState] = useState<Record<string, ActionPhase>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const fetchOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { orders?: VpnOrder[] };
      if (data.orders) {
        setOrders(data.orders);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders(false);
    const interval = setInterval(() => fetchOrders(true), 5000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const handleAction = async (id: string, action: "approve" | "reject") => {
    setActionState((prev) => ({ ...prev, [id]: "loading" }));

    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const data = (await res.json()) as { order?: VpnOrder };
      if (!res.ok || !data.order) {
        setActionState((prev) => ({ ...prev, [id]: "idle" }));
        showToast("خطا در بروزرسانی سفارش");
        return;
      }

      // Show green checkmark animation immediately (optimistic feel)
      setActionState((prev) => ({
        ...prev,
        [id]: action === "approve" ? "success" : "rejected",
      }));

      showToast(
        action === "approve"
          ? "اشتراک با موفقیت ساخته و ارسال شد ✓"
          : "سفارش رد شد"
      );

      setTimeout(() => {
        setOrders((prev) =>
          prev.map((o) => (o.id === id ? data.order! : o))
        );
        setActionState((prev) => ({ ...prev, [id]: "idle" }));
      }, 650);
    } catch {
      setActionState((prev) => ({ ...prev, [id]: "idle" }));
      showToast("خطای ارتباط با سرور");
    }
  };

  const pendingCount = orders.filter((o) => o.status === "pending").length;
  const approvedCount = orders.filter((o) => o.status === "approved").length;

  const filteredOrders = orders.filter((o) => {
    if (filter === "all") return true;
    return o.status === filter;
  });

  return (
    <>
      <Toast message={toastMsg} />
      <ReceiptLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />

      {/* Header */}
      <header className="px-4 pt-5 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] border border-white/10 text-[#94A3B8] hover:text-[#F8FAFC] active:scale-95 transition"
            aria-label="بازگشت به فروشگاه"
          >
            <ArrowRight className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-base font-extrabold text-[#F8FAFC]">
              مدیریت سفارش‌ها
            </h1>
            <p className="text-[11px] text-[#94A3B8]">
              تایید سریع فیش و تحویل آنی
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchOrders(false)}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] border border-white/10 px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] active:scale-95 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>بروزرسانی</span>
        </button>
      </header>

      {/* Filter Tabs */}
      <div className="px-4 pb-3">
        <div className="glass-card rounded-xl p-1 grid grid-cols-3 gap-1">
          {(
            [
              { id: "pending", label: "در انتظار", count: pendingCount },
              { id: "approved", label: "تایید شده", count: approvedCount },
              { id: "all", label: "همه", count: orders.length },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`relative rounded-lg py-2 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  active ? "text-[#F8FAFC]" : "text-[#94A3B8]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-lg bg-white/10 border border-white/10"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={`relative z-10 rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                    tab.id === "pending" && tab.count > 0
                      ? "bg-[#F59E0B] text-[#09090B] font-extrabold"
                      : "bg-white/10 text-[#94A3B8]"
                  }`}
                >
                  {toPersianDigits(tab.count)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List */}
      <main className="flex-1 px-4 pb-10 space-y-4">
        {loading ? (
          <>
            <AdminSkeletonCard />
            <AdminSkeletonCard />
          </>
        ) : filteredOrders.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center space-y-2 mt-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#10B981]/15 text-[#10B981]">
              <Sparkles className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-[#F8FAFC]">
              همه سفارش‌ها بررسی شده‌اند
            </p>
            <p className="text-xs text-[#94A3B8]">
              سفارش جدیدی در این بخش وجود ندارد.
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
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  className="glass-card rounded-2xl p-3.5 space-y-3.5"
                >
                  {/* Large Clear Receipt Preview (Tap to Pinch/Zoom Fullscreen) */}
                  <button
                    type="button"
                    onClick={() => setLightboxSrc(order.receiptDataUrl)}
                    className="group relative w-full h-64 overflow-hidden rounded-xl bg-[#09090B] border border-white/[0.07] block focus:outline-none p-2"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={order.receiptDataUrl}
                      alt={`فیش سفارش ${order.orderCode}`}
                      className="h-full w-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#111216]/90 border border-white/12 px-3 py-1.5 text-[11px] font-semibold text-[#F8FAFC] backdrop-blur-md">
                      <Maximize2 className="h-3.5 w-3.5 text-[#10B981]" />
                      <span>بزرگنمایی</span>
                    </span>
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-[#111216]/90 border border-white/10 px-2.5 py-1 text-[10px] font-medium text-[#94A3B8] backdrop-blur-md tabular-nums">
                      <Clock className="h-3 w-3" />
                      {formatRelativeTimeFa(order.createdAt)}
                    </span>
                  </button>

                  {/* Bold Price + Plan + New/Renewal Badge Right Beneath Receipt */}
                  <div className="flex items-start justify-between gap-2 px-0.5">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-lg font-extrabold text-[#F8FAFC] tabular-nums">
                          {formatToman(order.amountToman)}{" "}
                          <span className="text-xs font-medium text-[#94A3B8]">
                            تومان
                          </span>
                        </span>

                        {/* New / Renewal Badge */}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            order.orderType === "renewal"
                              ? "bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30"
                              : "bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30"
                          }`}
                        >
                          {order.orderType === "renewal" ? "تمدید" : "جدید"}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-[#94A3B8] tabular-nums flex items-center gap-1.5 flex-wrap">
                        <span>
                          پلن {order.planName} ({order.trafficLabel}) •{" "}
                          {toPersianDigits(order.durationMonths)} ماهه
                        </span>
                        {order.customerContact && (
                          <span dir="ltr" className="text-[#94A3B8]/80">
                            • {order.customerContact}
                          </span>
                        )}
                      </p>
                      {order.existingSubCode && (
                        <p className="text-[11px] text-[#F59E0B] tabular-nums">
                          کد اشتراک قبلی:{" "}
                          <span dir="ltr">{order.existingSubCode}</span>
                        </p>
                      )}
                    </div>

                    <span
                      dir="ltr"
                      className="rounded-lg bg-white/5 border border-white/8 px-2 py-1 text-[11px] font-bold text-[#94A3B8] tabular-nums shrink-0"
                    >
                      {toPersianDigits(order.orderCode)}
                    </span>
                  </div>

                  {/* Thumb-Zone Action Buttons */}
                  {isPending ? (
                    <div className="space-y-2 pt-0.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        disabled={phase !== "idle"}
                        onClick={() => handleAction(order.id, "approve")}
                        className={`w-full flex items-center justify-center gap-2 rounded-xl py-3.5 px-4 text-sm font-extrabold transition ${
                          phase === "success"
                            ? "bg-[#10B981] text-[#09090B]"
                            : "bg-[#10B981] hover:bg-[#0ea572] text-[#09090B] shadow-[0_6px_20px_rgba(16,185,129,0.28)]"
                        }`}
                      >
                        {phase === "loading" ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>در حال ساخت اشتراک...</span>
                          </>
                        ) : phase === "success" ? (
                          <motion.span
                            initial={{ scale: 0.8 }}
                            animate={{ scale: 1 }}
                            className="inline-flex items-center gap-1.5"
                          >
                            <Check className="h-5 w-5 stroke-[3]" />
                            <span>تایید شد ✓</span>
                          </motion.span>
                        ) : (
                          <>
                            <Check className="h-4 w-4 stroke-[2.5]" />
                            <span>تایید و ساخت آنی اشتراک</span>
                          </>
                        )}
                      </motion.button>

                      <button
                        type="button"
                        disabled={phase !== "idle"}
                        onClick={() => handleAction(order.id, "reject")}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.04] hover:bg-rose-500/12 border border-white/8 hover:border-rose-500/30 py-2.5 text-xs font-semibold text-[#94A3B8] hover:text-rose-300 active:scale-[0.98] transition"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>رد سفارش</span>
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-between ${
                        order.status === "approved"
                          ? "bg-[#10B981]/12 border border-[#10B981]/25 text-[#10B981]"
                          : "bg-rose-500/12 border border-rose-500/25 text-rose-300"
                      }`}
                    >
                      <span>
                        {order.status === "approved"
                          ? "تایید شده و اشتراک ارسال شد ✓"
                          : "سفارش رد شده"}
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
      </main>
    </>
  );
}
