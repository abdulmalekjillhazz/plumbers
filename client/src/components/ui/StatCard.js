"use client";

export default function StatCard({
  title,
  value,
  description,
  icon,
  trend,
  className = "",
}) {
  return (
    <div
      className={`bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {title}
        </span>
        {icon && (
          <span className="h-9 w-9 rounded-2xl bg-[#0FB5A6]/10 text-[#0FB5A6] flex items-center justify-center text-base shrink-0">
            {icon}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
          {value}
        </div>
        {trend && (
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {trend}
          </span>
        )}
      </div>

      {description && (
        <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
          {description}
        </p>
      )}
    </div>
  );
}
