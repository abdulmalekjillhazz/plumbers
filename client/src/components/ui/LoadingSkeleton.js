"use client";

export function StatCardSkeleton() {
  return (
    <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded-full" />
        <div className="h-9 w-9 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
      </div>
      <div className="mt-4 h-7 w-16 bg-slate-200 dark:bg-slate-800 rounded-lg" />
      <div className="mt-2 h-2.5 w-32 bg-slate-100 dark:bg-slate-800/70 rounded-full" />
    </div>
  );
}

export function TableSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-16 bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 px-6 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 flex-1">
            <div className="h-9 w-9 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
            <div className="space-y-2 flex-1 max-w-md">
              <div className="h-3 w-1/3 bg-slate-200 dark:bg-slate-800 rounded-full" />
              <div className="h-2.5 w-2/3 bg-slate-100 dark:bg-slate-800/70 rounded-full" />
            </div>
          </div>
          <div className="h-7 w-20 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        </div>
      ))}
    </div>
  );
}

export default function LoadingSkeleton({ className = "h-6 w-full" }) {
  return (
    <div
      className={`animate-pulse bg-slate-200 dark:bg-slate-800 rounded-xl ${className}`}
    />
  );
}
