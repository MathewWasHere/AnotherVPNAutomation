"use client";

import { motion } from "framer-motion";
import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { DESTINATION_BANK_CARD } from "@/lib/plans";
import { formatCardGroups } from "@/lib/format";

interface BankCardProps {
  onCopied: () => void;
}

export function BankCard({ onCopied }: BankCardProps) {
  const [copiedJustNow, setCopiedJustNow] = useState(false);
  const groups = formatCardGroups(DESTINATION_BANK_CARD.rawNumber);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(DESTINATION_BANK_CARD.rawNumber);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = DESTINATION_BANK_CARD.rawNumber;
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
    <motion.button
      type="button"
      onClick={handleCopy}
      whileTap={{ scale: 0.985 }}
      className="group relative w-full aspect-[16/10] rounded-2xl overflow-hidden text-right focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
      aria-label="کپی شماره کارت بانکی"
    >
      {/* Brushed Dark Titanium / BluBank Black Surface */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(135deg, #171921 0%, #0E1015 55%, #141820 100%)",
        }}
      />
      {/* Subtle Top Specular Edge */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(90% 60% at 15% 0%, rgba(255, 255, 255, 0.06) 0%, transparent 70%)",
        }}
      />
      <div className="absolute inset-0 rounded-2xl border border-white/10 pointer-events-none" />

      <div className="relative z-10 flex h-full flex-col justify-between p-5">
        {/* Top Row */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#F8FAFC]">
              {DESTINATION_BANK_CARD.bankName}
            </p>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">
              {DESTINATION_BANK_CARD.holderName}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
              copiedJustNow
                ? "bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30"
                : "bg-white/[0.05] text-[#94A3B8] border border-white/[0.08] group-hover:text-[#F8FAFC]"
            }`}
          >
            {copiedJustNow ? (
              <>
                <Check className="h-3 w-3" />
                <span>کپی شد</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>کپی شماره کارت</span>
              </>
            )}
          </span>
        </div>

        {/* Middle: Metallic EMV Chip */}
        <div className="flex items-center justify-between pt-2">
          <div className="h-7 w-10 rounded-md border border-white/15 bg-gradient-to-br from-white/15 via-white/5 to-transparent flex items-center justify-center">
            <div className="h-4 w-6 rounded-[3px] border border-white/15" />
          </div>
          <span className="text-[10px] tracking-[0.2em] text-[#94A3B8]/60 font-semibold">
            SHETAB
          </span>
        </div>

        {/* Bottom: 4-Digit Spaced Card Number */}
        <div
          dir="ltr"
          className="flex items-center justify-between text-[20px] sm:text-[22px] font-bold tracking-[0.05em] text-[#F8FAFC] tabular-nums select-none pt-1"
        >
          {groups.map((grp, idx) => (
            <span key={idx}>{grp}</span>
          ))}
        </div>
      </div>
    </motion.button>
  );
}
