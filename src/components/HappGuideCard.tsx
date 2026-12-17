"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
  Tv,
  Monitor,
} from "lucide-react";

type PlatformId = "ios" | "android" | "windows" | "tv";

interface HappPlatform {
  id: PlatformId;
  label: string;
  shortLabel: string;
  storeLabel: string;
  href: string;
}

const HAPP_PLATFORMS: HappPlatform[] = [
  {
    id: "ios",
    label: "آیفون و آیپد (App Store)",
    shortLabel: "آیفون",
    storeLabel: "نصب از اپ‌استور",
    href: "https://apps.apple.com/us/app/happ-proxy-utility/id6504287215",
  },
  {
    id: "android",
    label: "اندروید (دانلود مستقیم APK)",
    shortLabel: "اندروید",
    storeLabel: "دانلود مستقیم",
    href: "https://github.com/Happ-proxy/happ-android/releases/latest/download/Happ.apk",
  },
  {
    id: "windows",
    label: "ویندوز (نصب‌کننده ۶۴ بیتی)",
    shortLabel: "ویندوز",
    storeLabel: "دانلود مستقیم",
    href: "https://github.com/Happ-proxy/happ-desktop/releases/latest/download/setup-Happ.x64.exe",
  },
  {
    id: "tv",
    label: "تلویزیون هوشمند (Google Play)",
    shortLabel: "تلویزیون",
    storeLabel: "نصب از گوگل‌پلی",
    href: "https://play.google.com/store/apps/details?id=com.happproxy",
  },
];

function detectPlatform(): PlatformId {
  if (typeof navigator === "undefined") return "ios";
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) {
    if (/TV|BRAVIA|GoogleTV|AFT|Shield/i.test(ua)) return "tv";
    return "android";
  }
  if (/Windows/i.test(ua)) return "windows";
  return "ios";
}

function PlatformIcon({ id }: { id: PlatformId }) {
  if (id === "tv") return <Tv className="h-4 w-4" aria-hidden="true" />;
  if (id === "windows") return <Monitor className="h-4 w-4" aria-hidden="true" />;
  return <Smartphone className="h-4 w-4" aria-hidden="true" />;
}

export function HappGuideCard({
  subUrl,
  onCopyLink,
}: {
  subUrl: string;
  onCopyLink: () => void;
}) {
  const [detected, setDetected] = useState<PlatformId>("ios");

  useEffect(() => {
    setDetected(detectPlatform());
  }, []);

  const primaryPlatform =
    HAPP_PLATFORMS.find((p) => p.id === detected) ?? HAPP_PLATFORMS[0];
  const otherPlatforms = HAPP_PLATFORMS.filter((p) => p.id !== primaryPlatform.id);

  const happDeepLink = `happ://add/${subUrl}`;

  return (
    <section
      aria-label="راهنمای اتصال در برنامه Happ"
      className="liquid-glass-bar liquid-glass-rim p-4 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2">
          <div className="liquid-glass-btn liquid-glass-rim flex h-8 w-8 items-center justify-center text-emerald-400">
            <PlatformIcon id={detected} />
          </div>
          <div>
            <h3 className="text-xs font-extrabold text-white">
              راهنمای اتصال سریع با برنامه Happ
            </h3>
            <p className="text-[11px] text-[#A1A1AA]">
              فقط همین لینک را کپی و در برنامه Happ ایمپورت کنید
            </p>
          </div>
        </div>
      </div>

      {/* Step 1: Download Happ for detected device */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-emerald-400">
              ۱. نصب برنامه Happ (پیشنهادی برای دستگاه شما)
            </p>
            <p className="text-xs font-extrabold text-white mt-0.5 truncate">
              {primaryPlatform.label}
            </p>
          </div>
          <a
            href={primaryPlatform.href}
            target="_blank"
            rel="noopener noreferrer"
            className="liquid-glass-btn liquid-glass-rim shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-extrabold text-white hover:bg-white/15 transition-colors duration-150"
          >
            <Download className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>{primaryPlatform.storeLabel}</span>
          </a>
        </div>

        {/* Other devices compact row */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.07]">
          <span className="text-[10px] text-[#A1A1AA] ml-1">سایر دستگاه‌ها:</span>
          {otherPlatforms.map((p) => (
            <a
              key={p.id}
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-white/[0.05] border border-white/10 px-2.5 py-1 text-[10px] font-bold text-white/85 hover:bg-white/10 transition-colors duration-150 inline-flex items-center gap-1"
            >
              <span>{p.shortLabel}</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-60" aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>

      {/* Step 2 & 3: 1-Tap Import or Copy + Connect */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 space-y-2.5">
        <div className="space-y-1.5 text-[11px] text-[#D4D4D8] leading-relaxed">
          <p className="flex items-start gap-2">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-extrabold text-white mt-0.5">
              ۲
            </span>
            <span>
              دکمه <strong className="text-white">«افزودن خودکار در Happ»</strong> را بزنید؛ یا لینک اشتراک را کپی کرده و داخل Happ با زدن <strong className="text-white">+</strong> گزینه <strong dir="ltr" className="text-white">Paste</strong> را انتخاب کنید.
            </span>
          </p>
          <p className="flex items-start gap-2">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-extrabold text-emerald-400 mt-0.5">
              ۳
            </span>
            <span>دکمه اتصال وسط برنامه Happ را بزنید تا متصل شوید.</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <a
            href={happDeepLink}
            onClick={onCopyLink}
            className="liquid-cta-primary py-2.5 px-3 text-[11px] font-extrabold flex items-center justify-center gap-1.5 text-center"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>افزودن خودکار در Happ</span>
          </a>
          <button
            type="button"
            onClick={onCopyLink}
            className="liquid-glass-btn liquid-glass-rim py-2.5 px-3 text-[11px] font-bold text-white flex items-center justify-center gap-1.5"
          >
            <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>کپی لینک برای Happ</span>
          </button>
        </div>
      </div>
    </section>
  );
}
