"use client";

import { useEffect } from "react";

type ModalProps = {
  onClose: () => void;
  tone?: "success" | "error";
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
};

export default function Modal({
  onClose,
  tone = "error",
  title,
  children,
  actions,
}: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-slate-950/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden w-full max-w-md">
        <div className="h-1.5 w-full grid grid-cols-3">
          <div className="bg-[#D52B1E]" />
          <div className="bg-[#FCD116]" />
          <div className="bg-[#007934]" />
        </div>
        <div className="p-6 sm:p-7">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${
              tone === "success"
                ? "bg-emerald-50 dark:bg-emerald-950 text-[#007934] dark:text-emerald-400"
                : "bg-red-50 dark:bg-red-950 text-[#D52B1E] dark:text-red-400"
            }`}
          >
            {tone === "success" ? (
              <svg className="w-6 h-6" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
            ) : (
              <svg className="w-6 h-6" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            )}
          </div>

          <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">{title}</h3>
          <div className="text-zinc-600 dark:text-zinc-300 text-sm leading-relaxed mb-6">
            {children}
          </div>

          <div className="flex justify-end">{actions}</div>
        </div>
      </div>
    </div>
  );
}
