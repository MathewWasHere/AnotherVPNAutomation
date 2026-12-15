"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 460, damping: 32 }}
          className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
        >
          <div className="liquid-glass-btn liquid-glass-rim flex items-center gap-2.5 px-4 py-2.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-black">
              <Check className="h-3 w-3 stroke-[3]" />
            </span>
            <span className="text-xs font-bold text-white whitespace-nowrap">
              {message}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
