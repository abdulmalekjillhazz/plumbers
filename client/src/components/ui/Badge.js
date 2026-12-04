"use client";

export default function Badge({ children, variant = "neutral", className = "" }) {
  const variants = {
    success:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
    warning:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
    error:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60",
    info:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60",
    teal:
      "bg-[#0FB5A6]/10 text-[#0FB5A6] border-[#0FB5A6]/25 dark:bg-[#0FB5A6]/20 dark:text-[#13c9b9] dark:border-[#0FB5A6]/30",
    neutral:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${variants[variant] || variants.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
