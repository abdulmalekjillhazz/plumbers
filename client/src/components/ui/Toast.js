"use client";

import { useEffect } from "react";

export default function Toast({
  message,
  type = "info",
  onClose,
  duration = 4500,
}) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => {
      onClose?.();
    }, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  const styles = {
    success:
      "bg-emerald-600 text-white border-emerald-500",
    error:
      "bg-rose-600 text-white border-rose-500",
    warning:
      "bg-amber-500 text-slate-950 border-amber-400",
    info:
      "bg-[#0A2540] text-white border-slate-700",
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full px-4 sm:px-0">
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border shadow-xl text-xs font-semibold ${styles[type] || styles.info}`}
      >
        <span>{message}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="opacity-80 hover:opacity-100 text-sm leading-none cursor-pointer"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
