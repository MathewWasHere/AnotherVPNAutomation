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
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
        >
          <div className="flex items-center gap-2 rounded-full bg-[#181A20]/95 border border-white/12 px-4 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.6)] backdrop-blur-xl">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#10B981] text-[#09090B]">
              <Check className="h-2.5 w-2.5 stroke-[3]" />
            </span>
            <span className="text-xs font-semibold text-[#F8FAFC] whitespace-nowrap">
              {message}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
