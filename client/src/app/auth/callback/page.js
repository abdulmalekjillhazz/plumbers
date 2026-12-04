"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "../../../store/authStore";

export default function GoogleCallbackPage() {
  const router = useRouter();
  const started = useRef(false);
  const completeGoogleLogin = useAuthStore((state) => state.completeGoogleLogin);
  const fetchMe = useAuthStore((state) => state.fetchMe);
  const logout = useAuthStore((state) => state.logout);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const finishLogin = async () => {
      const token = new URLSearchParams(window.location.search).get("token");
      window.history.replaceState({}, document.title, window.location.pathname);

      if (!token) {
        router.replace("/login?error=google_failed");
        return;
      }

      completeGoogleLogin(token);
      const user = await fetchMe();
      if (user) {
        if (user.role === "superadmin") {
          router.replace("/admin");
        } else if (user.role === "customer") {
          router.replace("/chat");
        } else {
          router.replace("/dashboard");
        }
      } else {
        logout();
        router.replace("/login?error=google_failed");
      }
    };

    finishLogin();
  }, [completeGoogleLogin, fetchMe, logout, router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#F7FAFD] dark:bg-[#0D1117] px-4">
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] px-8 py-7 text-center shadow-xl">
        <div className="mx-auto mb-4 h-10 w-10 rounded-full border-4 border-[#0FB5A6]/20 border-t-[#0FB5A6] animate-spin" />
        <h1 className="text-lg font-bold text-[#0A2540] dark:text-white">Finishing secure sign-in</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Checking your practice invitation...</p>
      </div>
    </main>
  );
}
