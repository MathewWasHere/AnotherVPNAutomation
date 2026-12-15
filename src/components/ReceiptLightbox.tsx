"use client";

import { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";

interface ReceiptLightboxProps {
  src: string | null;
  onClose: () => void;
}

export function ReceiptLightbox({ src, onClose }: ReceiptLightboxProps) {
  const [scale, setScale] = useState(1);
  const lastDistRef = useRef<number | null>(null);

  const resetAndClose = () => {
    setScale(1);
    onClose();
  };

  useEffect(() => {
    if (!src) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setScale(1);
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [src, onClose]);

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (lastDistRef.current !== null) {
        const delta = dist / lastDistRef.current;
        setScale((prev) => Math.min(4, Math.max(1, prev * delta)));
      }
      lastDistRef.current = dist;
    }
  };

  const handleTouchEnd = () => {
    lastDistRef.current = null;
  };

  return (
    <AnimatePresence>
      {src && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="پیش‌نمایش تمام‌صفحه فیش واریزی"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-xl flex flex-col overscroll-contain"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between px-4 py-4 z-10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(4, s + 0.5))}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#F8FAFC] active:scale-[0.95] transition-[transform,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                aria-label="بزرگنمایی"
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(1, s - 0.5))}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#F8FAFC] active:scale-[0.95] transition-[transform,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                aria-label="کوچک‌نمایی"
              >
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
              </button>
              {scale > 1 && (
                <button
                  type="button"
                  onClick={() => setScale(1)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#F8FAFC] active:scale-[0.95] transition-[transform,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                  aria-label="بازنشانی"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={resetAndClose}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/12 text-[#F8FAFC] active:scale-[0.95] transition-[transform,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              aria-label="بستن"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Pinch / Double-Tap Zoomable Image */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) resetAndClose();
            }}
            onDoubleClick={() => setScale((s) => (s > 1 ? 1 : 2.2))}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="flex-1 overflow-auto flex items-center justify-center p-4 touch-pinch-zoom"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt="فیش واریزی تمام‌صفحه"
              style={{
                transform: `scale(${scale})`,
                transition: "transform 0.15s ease-out",
              }}
              className="max-h-[82dvh] max-w-full rounded-xl object-contain select-none"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
