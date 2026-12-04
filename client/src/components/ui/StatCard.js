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
      className={`bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
          {title}
        </span>
        {icon && (
          <span className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200 flex items-center justify-center text-base shrink-0">
            {icon}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <div className="text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-white tracking-tight">
          {value}
        </div>
        {trend && (
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {trend}
          </span>
        )}
      </div>

      {description && (
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </p>
      )}
    </div>
  );
}
