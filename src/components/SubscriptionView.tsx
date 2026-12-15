"use client";

import { useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Copy,
  Check,
  ShieldCheck,
  Smartphone,
  ChevronLeft,
} from "lucide-react";
import type { VpnOrder } from "@/lib/orders-store";
import { toPersianDigits } from "@/lib/format";
import { Toast } from "./Toast";

export function SubscriptionView({ order }: { order: VpnOrder }) {
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const subUrl = order.subscriptionUrl || "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(subUrl);
    } catch {
      // fallback
    }
    setCopied(true);
    setToast("لینک اشتراک کپی شد ✓");
    setTimeout(() => {
      setToast(null);
      setCopied(false);
    }, 2000);
  };

  const apps = [
    {
      name: "v2rayNG (اندروید)",
      subtitle: "نصب مستقیم و خودکار",
      href: `v2rayng://install-sub?url=${encodeURIComponent(subUrl)}`,
    },
    {
      name: "Streisand (آیفون / iOS)",
      subtitle: "اتصال سریع در iOS",
      href: `streisand://import/${subUrl}`,
    },
    {
      name: "Hiddify (همه سیستم‌ها)",
      subtitle: "اندروید، آیفون، ویندوز و مک",
      href: `hiddify://import/${subUrl}`,
    },
  ];

  const statusLabel =
    order.status === "approved"
      ? "فعال"
      : order.status === "pending"
      ? "در انتظار تایید"
      : "نیاز به بررسی";

  return (
    <>
      <Toast message={toast} />
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3 mb-4">
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between">
          <Link
            href="/"
            aria-label="بازگشت به فروشگاه"
            className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>بازگشت</span>
          </Link>
          <span
            dir="ltr"
            className="text-xs font-extrabold text-white tabular-nums px-2"
          >
            {toPersianDigits(order.orderCode)}
          </span>
        </div>
      </header>

      <main className="flex-1 px-4 pb-12 space-y-4">
        <div className="liquid-glass-bar liquid-glass-rim p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="liquid-glass-btn liquid-glass-rim flex h-10 w-10 shrink-0 items-center justify-center text-white">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-extrabold text-white truncate">
                  {order.planName} • {order.trafficLabel}
                </h1>
                <p className="text-xs text-[#A1A1AA]">
                  مدت اعتبار: {toPersianDigits(order.durationMonths)} ماه
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold border ${
                order.status === "approved"
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                  : order.status === "pending"
                  ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  : "bg-red-600/20 text-red-300 border-red-500/40"
              }`}
            >
              {statusLabel}
            </span>
          </div>

          {subUrl ? (
            <>
              <div className="flex flex-col items-center py-2">
                <div className="rounded-2xl bg-white p-3.5 shadow-lg">
                  <QRCodeSVG
                    value={subUrl}
                    size={164}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#000000"
                  />
                </div>
              </div>

              <div
                dir="ltr"
                className="rounded-2xl bg-black/70 border border-white/15 px-3.5 py-2.5 text-xs text-white/80 font-mono truncate select-all"
              >
                {subUrl}
              </div>

              <button
                type="button"
                onClick={copyLink}
                className="liquid-cta-primary w-full flex items-center justify-center gap-2 py-3.5 text-sm font-extrabold"
              >
                {copied ? (
                  <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{copied ? "کپی شد ✓" : "کپی لینک اتصال"}</span>
              </button>
            </>
          ) : (
            <p className="text-xs text-[#A1A1AA] text-center py-4 leading-relaxed">
              {order.status === "pending"
                ? "سفارش شما در حال بررسی است و به محض تایید لینک اتصال نمایش داده می‌شود."
                : order.rejectionReason || "سفارش نیاز به بررسی مجدد دارد."}
            </p>
          )}
        </div>

        {/* 1-Tap Import into Apps — Apple HIG Grouped List */}
        {subUrl && (
          <section className="liquid-glass-bar liquid-glass-rim p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-white px-1">
              <Smartphone className="h-4 w-4 text-white" aria-hidden="true" />
              <span>باز کردن با ۱ کلیک در اپلیکیشن</span>
            </div>
            <div className="divide-y divide-white/[0.08] rounded-2xl bg-white/[0.03] px-3.5">
              {apps.map((app) => (
                <a
                  key={app.name}
                  href={app.href}
                  className="flex items-center justify-between py-3 text-right transition-opacity duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-xl"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">{app.name}</p>
                    <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                      {app.subtitle}
                    </p>
                  </div>
                  <ChevronLeft
                    className="h-4 w-4 text-[#A1A1AA] shrink-0"
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
