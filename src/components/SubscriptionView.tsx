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
      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3 mb-4">
        <div className="liquid-glass-island liquid-glass-rim px-4 py-2.5 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A1A1AA] hover:text-white transition"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>بازگشت</span>
          </Link>
          <span dir="ltr" className="text-xs font-extrabold text-white">
            {toPersianDigits(order.orderCode)}
          </span>
        </div>
      </header>

      <main className="flex-1 px-4 pb-10 space-y-4">
        <div className="liquid-glass-bar liquid-glass-rim p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="liquid-glass-btn liquid-glass-rim flex h-10 w-10 shrink-0 items-center justify-center text-white">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-extrabold text-white truncate">
                  اشتراک {order.planName} • {order.trafficLabel}
                </h1>
                <p className="text-xs text-[#A1A1AA]">
                  مدت اعتبار: {toPersianDigits(order.durationMonths)} ماه
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-black">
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
                className="liquid-cta-primary w-full flex items-center justify-center gap-2 py-3.5 text-sm font-extrabold"
              >
                <Copy className="h-4 w-4" />
                <span>کپی لینک اتصال</span>
              </button>
            </>
          )}
        </div>

        {/* 1-Tap Import into Apps */}
        {subUrl && (
          <div className="liquid-glass-bar liquid-glass-rim p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-white px-1">
              <Smartphone className="h-4 w-4 text-white" />
              <span>با یه کلیک تو اپلیکیشن باز کن</span>
            </div>
            {apps.map((app) => (
              <a
                key={app.name}
                href={app.href}
                className="liquid-glass-btn liquid-glass-rim flex items-center justify-between px-4 py-3 text-xs font-bold text-white"
              >
                <span>{app.name}</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#A1A1AA]" />
              </a>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
