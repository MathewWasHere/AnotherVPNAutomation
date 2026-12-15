"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  showCloseButton?: boolean;
}

const SWIPE_THRESHOLD = 90;
const VELOCITY_THRESHOLD = 0.11;

/**
 * Native iOS-style drag-to-dismiss Bottom Sheet.
 * Applies boundary damping when pulled upward, momentum-based flick dismissal,
 * Escape key handling, and safe-area padding.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = "max-w-[460px]",
  showCloseButton = true,
}: BottomSheetProps) {
  const shouldReduceMotion = useReducedMotion();
  const sheetRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragStartTimeRef = useRef(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!open) {
      setDragOffset(0);
      setIsDragging(false);
      draggingRef.current = false;
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore secondary pointers or presses inside inputs/buttons
    if (draggingRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, textarea, select")) return;

    draggingRef.current = true;
    setIsDragging(true);
    dragStartYRef.current = e.clientY;
    dragStartTimeRef.current = performance.now();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const rawDelta = e.clientY - dragStartYRef.current;
    // Apply rubber-band friction if pulled upward past top edge
    if (rawDelta < 0) {
      const damped = -Math.pow(Math.abs(rawDelta), 0.65);
      setDragOffset(damped);
    } else {
      setDragOffset(rawDelta);
    }
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);

    const elapsed = Math.max(1, performance.now() - dragStartTimeRef.current);
    const velocity = dragOffset / elapsed;

    if (dragOffset >= SWIPE_THRESHOLD || velocity > VELOCITY_THRESHOLD) {
      setDragOffset(0);
      onClose();
    } else {
      setDragOffset(0);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title || "پنجره"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center px-0 sm:px-3"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={sheetRef}
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0.9, transform: "translateY(100%)" }
            }
            animate={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 1, transform: "translateY(0%)" }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0.85, transform: "translateY(100%)" }
            }
            transition={{
              duration: 0.28,
              ease: [0.32, 0.72, 0, 1],
            }}
            style={
              isDragging || dragOffset !== 0
                ? {
                    transform: `translateY(${dragOffset}px)`,
                    transition: isDragging
                      ? "none"
                      : "transform 220ms cubic-bezier(0.23, 1, 0.32, 1)",
                  }
                : undefined
            }
            className={`ios-sheet-surface liquid-glass-rim w-full ${maxWidthClass} max-h-[90dvh] flex flex-col`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle Zone */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`pt-2.5 pb-2 px-5 shrink-0 select-none ${
                isDragging ? "cursor-grabbing" : "cursor-grab"
              }`}
            >
              <div className="mx-auto h-1 w-9 rounded-full bg-white/25 mb-3" />

              {(title || showCloseButton) && (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {title && (
                      <h2 className="text-base font-extrabold text-white truncate">
                        {title}
                      </h2>
                    )}
                    {subtitle && (
                      <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-relaxed">
                        {subtitle}
                      </p>
                    )}
                  </div>
                  {showCloseButton && (
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="بستن"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#A1A1AA] hover:text-white active:scale-[0.95] transition-[transform,color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto px-5 pb-safe pb-5 pt-1 space-y-4 overscroll-contain">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
