"use client";

import { motion } from "framer-motion";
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
      className="liquid-glass-bar liquid-glass-rim group relative w-full aspect-[16/10] overflow-hidden text-right active:scale-[0.97] transition-[transform,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/85"
      aria-label="کپی شماره کارت بانکی"
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(145deg, rgba(255,255,255,0.08) 0%, rgba(12,12,14,0.85) 55%, rgba(255,255,255,0.04) 100%)",
        }}
      />

      <div className="relative z-10 flex h-full flex-col justify-between p-5">
        {/* Top Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-white truncate">{bankName}</p>
            <p className="text-xs text-[#A1A1AA] mt-0.5 truncate">به نام: {holderName}</p>
          </div>

          <span
            aria-live="polite"
            className={`liquid-glass-btn liquid-glass-rim inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-[background-color,color] duration-200 ${
              copiedJustNow ? "bg-white text-black" : "text-white"
            }`}
          >
            {copiedJustNow ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>کپی شد</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>کپی شماره کارت</span>
              </>
            )}
          </span>
        </div>

        {/* Middle: Monochrome EMV Chip */}
        <div className="flex items-center justify-between pt-2" aria-hidden="true">
          <div className="h-7 w-10 rounded-md border border-white/20 bg-white/10 flex items-center justify-center">
            <div className="h-4 w-6 rounded-[3px] border border-white/20" />
          </div>
          <span className="text-[10px] tracking-[0.22em] text-white/40 font-semibold">
            SHETAB
          </span>
        </div>

        {/* Bottom: Large 4-Digit Spaced Card Number */}
        <div
          dir="ltr"
          className="flex items-center justify-between text-[21px] sm:text-[23px] font-extrabold tracking-[0.05em] text-white tabular-nums select-none pt-1"
        >
          {groups.map((grp, idx) => (
            <span key={idx}>{grp}</span>
          ))}
        </div>
      </div>
    </button>
  );
}
