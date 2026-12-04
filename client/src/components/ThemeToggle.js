"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useThemeStore } from "../store/themeStore";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function ThemeToggle({ className = "" }) {
  const { theme, initTheme, toggleTheme } = useThemeStore();
  const mounted = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  useEffect(() => {
    if (typeof window !== "undefined") {
      initTheme();
    }
  }, [initTheme]);

  const isDark = mounted ? theme === "dark" : false;

  return (
    <button
      onClick={toggleTheme}
      type="button"
      suppressHydrationWarning
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`p-2 rounded-full border border-slate-200 dark:border-slate-700/80 bg-white/90 dark:bg-[#161B22]/90 text-slate-600 dark:text-slate-300 hover:text-[#0FB5A6] dark:hover:text-[#0FB5A6] hover:border-[#0FB5A6]/40 transition-all duration-200 shadow-sm active:scale-95 flex items-center justify-center ${className}`}
    >
      {isDark ? (
        <svg className="w-4 h-4 text-[#FFC857]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ) : (
        <svg className="w-4 h-4 text-slate-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      )}
    </button>
  );
}
