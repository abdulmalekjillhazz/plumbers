import { create } from "zustand";

export const useThemeStore = create((set, get) => ({
  theme: "light",

  initTheme: () => {
    if (typeof window === "undefined") return;

    const stored = localStorage.getItem("reviewpilot_theme");
    const theme = stored === "dark" ? "dark" : "light";
    document.documentElement.classList.toggle("dark", theme === "dark");
    set({ theme });
  },

  toggleTheme: () => {
    if (typeof window === "undefined") return;

    const next = get().theme === "dark" ? "light" : "dark";
    localStorage.setItem("reviewpilot_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
    set({ theme: next });
  },
}));
