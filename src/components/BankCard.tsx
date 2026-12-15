"use client";

import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { formatCardGroups } from "@/lib/format";

interface BankCardProps {
  rawNumber: string;
  bankName: string;
  holderName: string;
  onCopied: () => void;
}

export function BankCard({
  rawNumber,
  bankName,
  holderName,
  onCopied,
}: BankCardProps) {
  const [copiedJustNow, setCopiedJustNow] = useState(false);
  const groups = formatCardGroups(rawNumber);

  const handleCopy = async () => {
    const clean = rawNumber.replace(/\D/g, "");
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = clean;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedJustNow(true);
    onCopied();
    setTimeout(() => setCopiedJustNow(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="liquid-glass-bar liquid-glass-rim group relative w-full overflow-hidden text-right p-4 sm:p-5 active:scale-[0.975] transition-[transform,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/85"
      aria-label="کپی شماره کارت بانکی"
    >
      {/* Subtle Ambient Spotlight Behind Spinning Card */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(60% 90% at 18% 50%, rgba(255,255,255,0.08) 0%, transparent 70%), linear-gradient(145deg, rgba(255,255,255,0.05) 0%, rgba(10,10,12,0.88) 65%, rgba(255,255,255,0.03) 100%)",
        }}
      />

      <div className="relative z-10 flex items-center justify-between gap-4">
        {/* Right Column: Instant Legible Card Details & 1-Tap Copy */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-3.5">
          <div>
            <p className="text-sm font-extrabold text-white truncate">
              {bankName}
            </p>
            <p className="text-xs text-[#A1A1AA] mt-0.5 truncate">
              به نام: <span className="text-white/90 font-semibold">{holderName}</span>
            </p>
          </div>

          <div
            dir="ltr"
            className="grid grid-cols-4 gap-1.5 text-[15px] sm:text-[17px] font-extrabold text-white tabular-nums tracking-[0.02em] select-none"
          >
            {groups.map((grp, idx) => (
              <span key={idx} className="text-center">
                {grp}
              </span>
            ))}
          </div>

          <div>
            <span
              aria-live="polite"
              className={`liquid-glass-btn liquid-glass-rim inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold transition-[background-color,color] duration-200 ${
                copiedJustNow ? "bg-white text-black" : "text-white"
              }`}
            >
              {copiedJustNow ? (
                <>
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                  <span>کپی شد ✓</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>کپی شماره کارت</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Left Column: Real 3D Double-Sided Spinning BluBank Black Card */}
        <div
          aria-hidden="true"
          className="blubank-perspective shrink-0 w-[108px] h-[170px] sm:w-[116px] sm:h-[182px] flex items-center justify-center select-none pointer-events-none"
        >
          <div className="blubank-3d-stage">
            {/* FRONT FACE — Gold EMV Chip, "bank, but lovely", Blu "b" Logo */}
            <div className="blubank-face flex flex-col justify-between p-3">
              {/* Metallic gold EMV chip */}
              <div className="pt-2.5 pl-4">
                <div
                  className="w-6 h-5 rounded-[3.5px] border border-amber-200/40 relative overflow-hidden"
                  style={{
                    background:
                      "linear-gradient(135deg, #f6e29c 0%, #c89d3c 55%, #f3da8b 100%)",
                  }}
                >
                  <div className="absolute inset-x-0.5 inset-y-0.5 grid grid-cols-3 gap-[1.5px] opacity-40">
                    <span className="bg-amber-950/60 rounded-[1px]" />
                    <span className="bg-amber-950/60 rounded-[1px]" />
                    <span className="bg-amber-950/60 rounded-[1px]" />
                  </div>
                </div>
              </div>

              {/* Center slogan */}
              <div dir="ltr" className="text-center">
                <span className="text-[9.5px] font-medium tracking-tight text-white/80">
                  bank, but lovely
                </span>
              </div>

              {/* Bottom-left Blu logo */}
              <div dir="ltr" className="flex items-end justify-start pl-1 pb-0.5">
                <svg
                  width="13"
                  height="17"
                  viewBox="0 0 18 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="opacity-90"
                >
                  <circle cx="9" cy="3.5" r="1.8" fill="white" />
                  <path
                    d="M4.5 7.5V19.5M4.5 14.2C4.5 11.4 6.6 9.5 9.2 9.5C11.9 9.5 14 11.6 14 14.5C14 17.4 11.9 19.5 9.2 19.5C6.6 19.5 4.5 17.6 4.5 14.5Z"
                    stroke="white"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* BACK FACE — Vertical Magstripe, User Holder Name, 4x4 Stacked Card Number, SamanBank */}
            <div className="blubank-face blubank-face-back relative flex flex-col justify-between p-2.5 pl-6">
              {/* Vertical Left Magstripe matching BluBank video */}
              <div
                className="absolute inset-y-0 left-2 w-3.5 bg-[#050506]"
                style={{
                  boxShadow: "inset 1px 0 0 rgba(255,255,255,0.05), inset -1px 0 0 rgba(255,255,255,0.04)",
                }}
              />

              {/* Top: User's Real Name (no stranger name) */}
              <div className="text-right pt-1 pr-0.5">
                <p className="text-[8.5px] font-bold text-white/90 truncate leading-tight">
                  {holderName}
                </p>
              </div>

              {/* Middle: 4 Vertically Stacked 4-Digit Card Groups */}
              <div
                dir="ltr"
                className="flex flex-col items-start pl-1.5 space-y-[1.5px] text-[10px] font-extrabold text-white/95 tabular-nums leading-[1.15] tracking-wider"
              >
                {groups.map((grp, idx) => (
                  <span key={idx}>{grp}</span>
                ))}
              </div>

              {/* Bottom: SamanBank subtle mark */}
              <div dir="ltr" className="flex items-center justify-end pr-0.5 pb-0.5">
                <span className="text-[7px] font-semibold tracking-tight text-white/60">
                  SamanBank
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </button>
  );
}
