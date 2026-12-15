"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {message && (
          <motion.div
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: "translate(-50%, 10px) scale(0.96)" }
            }
            animate={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 1, transform: "translate(-50%, 0px) scale(1)" }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: "translate(-50%, 6px) scale(0.97)" }
            }
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="fixed bottom-28 left-1/2 z-50 pointer-events-none"
          >
            <div className="liquid-glass-btn liquid-glass-rim flex items-center gap-2.5 px-4 py-2.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-black">
                <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
              </span>
              <span className="text-xs font-bold text-white whitespace-nowrap">
                {message}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
