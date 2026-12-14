"use client";

import { useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Copy,
  ShieldCheck,
  Smartphone,
  ExternalLink,
} from "lucide-react";
import type { VpnOrder } from "@/lib/orders-store";
import { toPersianDigits } from "@/lib/format";
import { Toast } from "./Toast";

export function SubscriptionView({ order }: { order: VpnOrder }) {
  const [toast, setToast] = useState<string | null>(null);

  const subUrl = order.subscriptionUrl || "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(subUrl);
    } catch {
      // fallback
    }
    setToast("لینک اشتراک کپی شد ✓");
    setTimeout(() => setToast(null), 2000);
  };

  const apps = [
    {
      name: "v2rayNG (اندروید)",
      href: `v2rayng://install-sub?url=${encodeURIComponent(subUrl)}`,
    },
    {
      name: "Streisand (آیفون / iOS)",
      href: `streisand://import/${subUrl}`,
    },
    {
      name: "Hiddify (همه سیستم‌ها)",
      href: `hiddify://import/${subUrl}`,
    },
  ];

  return (
    <>
      <Toast message={toast} />
      <header className="px-4 pt-5 pb-3 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] border border-white/10 px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>بازگشت</span>
        </Link>
        <span className="text-xs font-bold text-[#10B981]">
          سفارش {toPersianDigits(order.orderCode)}
        </span>
      </header>

      <main className="flex-1 px-4 pb-10 space-y-4">
        <div className="glass-card rounded-2xl p-5 space-y-4 border-[#10B981]/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-[#F8FAFC]">
                  اشتراک {order.planName} • {order.trafficLabel}
                </h1>
                <p className="text-xs text-[#94A3B8]">
                  مدت اعتبار: {toPersianDigits(order.durationMonths)} ماه
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#10B981]/15 border border-[#10B981]/30 px-2.5 py-1 text-[11px] font-bold text-[#10B981]">
              فعال
            </span>
          </div>

          {subUrl && (
            <>
              <div className="flex flex-col items-center py-2">
                <div className="rounded-2xl bg-white p-3.5 shadow-lg">
                  <QRCodeSVG
                    value={subUrl}
                    size={164}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#09090B"
                  />
                </div>
              </div>

              <div
                dir="ltr"
                className="rounded-xl bg-[#09090B]/80 border border-white/10 px-3.5 py-2.5 text-xs text-[#94A3B8] font-mono truncate select-all"
              >
                {subUrl}
              </div>

              <button
                type="button"
                onClick={copyLink}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#10B981] py-3.5 text-sm font-extrabold text-[#09090B] active:scale-[0.98] transition"
              >
                <Copy className="h-4 w-4" />
                <span>کپی لینک اتصال</span>
              </button>
            </>
          )}
        </div>

        {/* 1-Tap Import into Apps */}
        {subUrl && (
          <div className="glass-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#F8FAFC] px-1">
              <Smartphone className="h-4 w-4 text-[#10B981]" />
              <span>با یه کلیک تو اپلیکیشن باز کن</span>
            </div>
            {apps.map((app) => (
              <a
                key={app.name}
                href={app.href}
                className="flex items-center justify-between rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/8 px-3.5 py-3 text-xs font-semibold text-[#F8FAFC] transition"
              >
                <span>{app.name}</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#94A3B8]" />
              </a>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
