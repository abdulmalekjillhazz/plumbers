"use client";

import Button from "./Button";

export default function EmptyState({
  icon = "📭",
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-10 text-center shadow-sm">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-2xl mb-4">
        {icon}
      </div>
      {title && (
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          {title}
        </h3>
      )}
      {description && (
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5 leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <div className="mt-5">
          <Button size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
