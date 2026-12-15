"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import confetti from "canvas-confetti";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, Gift, Copy, Check, Sparkles } from "lucide-react";
import { toPersianDigits } from "@/lib/format";
import { Toast } from "./Toast";

interface GiftRevealProps {
  giftCode: string;
  planName: string;
  trafficLabel: string;
  durationMonths: number;
  status: string;
  subscriptionUrl: string | null;
}

export function GiftRevealClient({
  giftCode,
  planName,
  trafficLabel,
  durationMonths,
  status,
  subscriptionUrl,
}: GiftRevealProps) {
  const shouldReduceMotion = useReducedMotion();
  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const handleOpen = () => {
    setOpened(true);
    confetti({
      particleCount: 80,
      spread: 75,
      origin: { y: 0.55 },
      colors: ["#FFFFFF", "#D4D4D8", "#10B981"],
      disableForReducedMotion: true,
    });
  };

  const copyLink = () => {
    if (!subscriptionUrl) return;
    navigator.clipboard?.writeText(subscriptionUrl);
    setCopied(true);
    setToast("لینک اشتراک کپی شد ✓");
    setTimeout(() => {
      setToast(null);
      setCopied(false);
    }, 2000);
  };

  return (
    <>
      <Toast message={toast} />

      <header className="sticky top-[max(12px,env(safe-area-inset-top))] z-40 mx-4 mt-3">
        <div className="liquid-glass-island liquid-glass-rim px-3 py-2 flex items-center justify-between">
          <Link
            href="/"
            aria-label="صفحه اصلی"
            className="liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>فروشگاه</span>
          </Link>
          <span
            dir="ltr"
            className="text-xs font-extrabold text-[#A1A1AA] tabular-nums px-2"
          >
            {giftCode}
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <AnimatePresence mode="wait">
          {!opened ? (
            <motion.div
              key="closed"
              initial={{ opacity: 0, transform: "scale(0.95)" }}
              animate={{ opacity: 1, transform: "scale(1)" }}
              exit={{ opacity: 0, transform: "scale(0.95)" }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="liquid-glass-bar liquid-glass-rim w-full p-7 text-center space-y-5"
            >
              <motion.div
                animate={
                  shouldReduceMotion
                    ? undefined
                    : {
                        transform: [
                          "translateY(0px)",
                          "translateY(-6px)",
                          "translateY(0px)",
                        ],
                      }
                }
                transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }}
                className="mx-auto liquid-glass-btn liquid-glass-rim h-20 w-20 flex items-center justify-center text-white"
              >
                <Gift className="h-10 w-10" aria-hidden="true" />
              </motion.div>
              <div className="space-y-1.5">
                <p dir="ltr" className="text-xs text-[#A1A1AA]">
                  {giftCode}
                </p>
                <h1 className="text-xl font-extrabold text-white">
                  یک اشتراک هدیه دارید!
                </h1>
                <p className="text-sm text-[#A1A1AA]">
                  {planName} ({trafficLabel}) • {toPersianDigits(durationMonths)} ماهه
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpen}
                className="liquid-cta-primary w-full py-4 text-sm font-extrabold flex items-center justify-center gap-2"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>باز کردن هدیه</span>
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="opened"
              initial={{ opacity: 0, transform: "scale(0.95)" }}
              animate={{ opacity: 1, transform: "scale(1)" }}
              transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
              className="liquid-glass-bar liquid-glass-rim w-full p-6 text-center space-y-4"
            >
              <h2 className="text-lg font-extrabold text-white">
                {status === "approved"
                  ? "هدیه شما آماده اتصال است!"
                  : "وضعیت هدیه"}
              </h2>
              {status === "approved" && subscriptionUrl ? (
                <>
                  <div className="inline-block rounded-2xl bg-white p-3.5">
                    <QRCodeSVG
                      value={subscriptionUrl}
                      size={164}
                      bgColor="#FFFFFF"
                      fgColor="#000000"
                    />
                  </div>
                  <div
                    dir="ltr"
                    className="rounded-2xl bg-black/70 border border-white/15 px-3.5 py-2.5 text-xs text-white/80 font-mono truncate select-all"
                  >
                    {subscriptionUrl}
                  </div>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="liquid-cta-primary w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{copied ? "کپی شد ✓" : "کپی لینک اشتراک"}</span>
                  </button>
                </>
              ) : (
                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  این هدیه هنوز در حال تایید پرداخت است. چند لحظه دیگر صفحه را رفرش کنید.
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}
