"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { BottomSheet } from "./BottomSheet";

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  badge?: number | string;
  icon?: ReactNode;
}

/**
 * Apple HIG iOS-style Segmented Control with smooth sliding indicator.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  activeBg = "#FFFFFF",
  activeText = "#000000",
  inactiveText = "#A1A1AA",
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  ariaLabel: string;
  activeBg?: string;
  activeText?: string;
  inactiveText?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="liquid-glass-bar liquid-glass-rim p-1.5 grid gap-1"
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        borderRadius: "22px",
      }}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        const isDefaultMono =
          activeBg.toUpperCase() === "#FFFFFF" ||
          activeBg.toUpperCase() === "#09090B";
        const resolvedActiveText = isDefaultMono ? "#FFFFFF" : activeText;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            style={{
              color: active ? resolvedActiveText : inactiveText,
              borderRadius: "16px",
            }}
            className="relative py-2.5 px-2 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 min-w-0"
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={
                  shouldReduceMotion
                    ? { duration: 0.05 }
                    : { type: "spring", duration: 0.34, bounce: 0.14 }
                }
                style={
                  isDefaultMono
                    ? {
                        borderRadius: "16px",
                        background:
                          "radial-gradient(120% 130% at 50% -15%, rgba(var(--cta-accent-rgb, 16, 185, 129), 0.38) 0%, rgba(var(--cta-accent-rgb, 16, 185, 129), 0.16) 58%, rgba(var(--cta-accent-rgb, 16, 185, 129), 0.26) 100%)",
                        border:
                          "1px solid rgba(var(--cta-accent-rgb, 16, 185, 129), 0.58)",
                        boxShadow:
                          "inset 0 1.5px 2px rgba(255, 255, 255, 0.35), 0 6px 16px rgba(var(--cta-accent-rgb, 16, 185, 129), 0.22)",
                      }
                    : {
                        borderRadius: "16px",
                        backgroundColor: activeBg,
                      }
                }
                className="absolute inset-0 shadow-md pointer-events-none"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5 truncate">
              {opt.icon}
              <span className="truncate">{opt.label}</span>
              {opt.badge !== undefined && opt.badge !== 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold tabular-nums ${
                    active ? "bg-white/15 text-current" : "bg-white/10 text-white"
                  }`}
                >
                  {opt.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Apple HIG System Toggle Switch — full-row accessible label & spring thumb.
 */
export function IosSwitchRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 py-2 cursor-pointer select-none">
      <div className="min-w-0">
        <p className="text-xs font-extrabold text-white">{label}</p>
        {description && (
          <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-relaxed">
            {description}
          </p>
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
          checked ? "bg-emerald-500" : "bg-white/15"
        }`}
      >
        <span
          className="inline-block h-6 w-6 rounded-full bg-white shadow-md transition-transform duration-200"
          style={{
            transform: checked ? "translateX(-20px)" : "translateX(0px)",
            transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)",
          }}
        />
      </button>
    </label>
  );
}

/**
 * Apple-style Destructive / Confirmation Bottom Sheet.
 */
export function ConfirmSheet({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = "انصراف",
  destructive = true,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title={title} subtitle={description}>
      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={`w-full py-3.5 text-sm font-extrabold flex items-center justify-center gap-2 transition-[transform,opacity] duration-150 active:scale-[0.97] rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
            destructive
              ? "bg-red-600 text-white shadow-[0_6px_20px_rgba(220,38,38,0.35)]"
              : "liquid-cta-primary"
          }`}
        >
          {confirmLabel}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="liquid-glass-btn liquid-glass-rim w-full py-3.5 text-sm font-bold text-white"
        >
          {cancelLabel}
        </button>
      </div>
    </BottomSheet>
  );
}
