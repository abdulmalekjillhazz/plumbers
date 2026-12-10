import Link from "next/link";
import BrandLogo from "./BrandLogo";
import ThemeToggle from "./ThemeToggle";

export default function PublicPageShell({ title, subtitle, updatedAt, children }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F2EA] text-[#21372F] dark:bg-[#0D1714] dark:text-[#F0F4E9]">
      <header className="sticky top-0 z-40 border-b border-[#dfe5da] bg-[#F4F2EA]/90 backdrop-blur-xl dark:border-slate-800 dark:bg-[#0D1714]/90">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" prefetch={true} className="flex items-center gap-2.5">
            <BrandLogo size={34} />
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              ReviewGrin
            </span>
          </Link>

          <nav className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-4 text-xs font-semibold">
            <Link href="/#faq" className="hover:text-[#0FB5A6]">
              FAQ
            </Link>
            <Link href="/privacy" prefetch={true} className="hover:text-[#0FB5A6]">
              Privacy
            </Link>
            <Link href="/terms" prefetch={true} className="hover:text-[#0FB5A6]">
              Terms
            </Link>
            <ThemeToggle />
            <Link
              href="/login"
              prefetch={true}
              className="rounded-full bg-[#173B33] px-4 py-2 text-white hover:opacity-90 dark:bg-[#0FB5A6] dark:text-[#0A2540]"
            >
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#dfe5da] bg-white p-6 sm:p-10 shadow-sm dark:border-slate-800 dark:bg-[#161B22]">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0FB5A6]">
            ReviewGrin Documentation
          </p>
          <h1 className="mt-2 text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {subtitle}
            </p>
          )}
          {updatedAt && (
            <p className="mt-2 text-xs text-slate-400">
              Last updated: {updatedAt}
            </p>
          )}

          <div className="mt-8 space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-8">
            {children}
          </div>
        </div>
      </main>

      <footer className="border-t border-[#dfe5da] bg-[#F4F2EA] dark:border-slate-800 dark:bg-[#0D1714] py-8 text-xs text-slate-500">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <BrandLogo size={24} />
            <span className="font-bold text-slate-800 dark:text-slate-200">ReviewGrin</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/" prefetch={true} className="hover:text-[#0FB5A6]">Home</Link>
            <Link href="/#faq" className="hover:text-[#0FB5A6]">FAQ</Link>
            <Link href="/privacy" prefetch={true} className="hover:text-[#0FB5A6]">Privacy Policy</Link>
            <Link href="/terms" prefetch={true} className="hover:text-[#0FB5A6]">Terms &amp; Conditions</Link>
          </div>
          <p>© {new Date().getFullYear()} ReviewGrin. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
