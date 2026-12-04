"use client";

export default function Select({
  label,
  hint,
  error,
  options = [],
  children,
  className = "",
  ...props
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label}
          {props.required && <span className="text-rose-500 ml-0.5">*</span>}
        </label>
      )}
      <select
        className={`w-full bg-slate-50 dark:bg-[#0D1117] border ${
          error
            ? "border-rose-500 focus:border-rose-500"
            : "border-slate-200 dark:border-slate-700/80 focus:border-[#0FB5A6]"
        } rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0FB5A6]/20 disabled:opacity-60 transition-colors ${className}`}
        {...props}
      >
        {options.length > 0
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      {hint && !error && (
        <p className="text-[11px] text-slate-400 dark:text-slate-500">{hint}</p>
      )}
      {error && <p className="text-[11px] text-rose-500">{error}</p>}
    </div>
  );
}
