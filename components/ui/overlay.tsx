"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { cn } from "./primitives";

/* ------------------------------ Drawer ------------------------------ */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = "max-w-[720px]",
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  width?: string;
  footer?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-[#043a3c]/45 backdrop-blur-[3px]" onClick={onClose} />
          <motion.div
            className={cn("relative h-full w-full bg-[#f6fbf9] border-l border-white/60 shadow-2xl flex flex-col", width)}
            initial={{ x: 60, opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 60, opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#064E50]/10 bg-white/70 backdrop-blur rounded-t-none">
              <div className="min-w-0">
                <h2 className="font-heading font-bold text-[17px] text-brand-ink truncate">{title}</h2>
                {subtitle && <p className="text-[12px] text-brand-slate/70 mt-0.5 truncate">{subtitle}</p>}
              </div>
              <button
                onClick={onClose}
                className="h-9 w-9 rounded-xl glass flex items-center justify-center text-brand-slate hover:text-brand-deep shrink-0"
                aria-label="Close"
              >
                <X size={17} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && (
              <div className="border-t border-[#064E50]/10 bg-white/75 backdrop-blur px-6 py-3.5 flex items-center justify-end gap-2">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------ Modal ------------------------------ */
export function Modal({
  open,
  onClose,
  title,
  children,
  width = "max-w-[480px]",
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: string;
  actions?: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-[#043a3c]/45 backdrop-blur-[3px]" onClick={onClose} />
          <motion.div
            className={cn("relative w-full glass-strong rounded-3xl p-6", width)}
            initial={{ scale: 0.94, y: 14, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 8, opacity: 0 }}
            transition={{ type: "spring", damping: 26, stiffness: 320 }}
          >
            <div className="flex items-center justify-between gap-4 mb-3">
              <h3 className="font-heading font-bold text-[16.5px] text-brand-ink">{title}</h3>
              <button
                onClick={onClose}
                className="h-8 w-8 rounded-lg glass flex items-center justify-center text-brand-slate hover:text-brand-deep"
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <div>{children}</div>
            {actions && <div className="mt-5 flex justify-end gap-2">{actions}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------ Toasts ------------------------------ */
export interface ToastMsg {
  id: number;
  title: string;
  body?: string;
  tone: "success" | "info" | "warn" | "error";
}

export function ToastHost({ toasts, dismiss }: { toasts: ToastMsg[]; dismiss: (id: number) => void }) {
  const tones: Record<ToastMsg["tone"], string> = {
    success: "border-l-[#38B84A]",
    info: "border-l-[#12C7C4]",
    warn: "border-l-[#F4B740]",
    error: "border-l-[#F07867]",
  };
  return (
    <div className="fixed bottom-5 right-5 z-[90] flex flex-col gap-2.5 w-[min(360px,calc(100vw-2.5rem))] no-print">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, x: 40, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40 }}
            className={cn(
              "glass-strong rounded-xl px-4 py-3 border-l-4 shadow-xl cursor-pointer",
              tones[t.tone]
            )}
            onClick={() => dismiss(t.id)}
          >
            <div className="font-semibold text-[13px] text-brand-ink">{t.title}</div>
            {t.body && <div className="text-[12px] text-brand-slate/75 mt-0.5 leading-snug">{t.body}</div>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
