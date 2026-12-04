"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import './landing.css';
import ThemeToggle from '../components/ThemeToggle';

const navItems = [
  { label: 'Platform', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
];

const featureCards = [
  {
    title: 'Compliant Review Requests',
    description: 'Invite patients to leave honest, unbiased Google reviews after their visits via verified direct links.',
  },
  {
    title: 'AI Response Copilot',
    description: 'Draft empathetic, healthcare-aware replies in seconds. You review, refine, and approve every word before publishing.',
  },
  {
    title: 'Multi-Tenant Reputation Hub',
    description: 'Track patient sentiment, star ratings, and response performance from one secure, dedicated practice dashboard.',
  },
  {
    title: 'Direct Google Publishing',
    description: 'Connect your Google Business Profile via secure OAuth 2.0 to sync reviews and publish approved responses instantly.',
  },
];

const steps = [
  {
    title: 'Connect',
    description: 'Authorize your Google Business Profile with official OAuth 2.0 and select your practice location.',
  },
  {
    title: 'Draft with AI',
    description: 'Receive alerts when patients leave reviews and generate custom drafts aligned with your practice voice.',
  },
  {
    title: 'Approve & Publish',
    description: 'Review and edit drafts with total control, publishing approved replies directly to Google Maps in one click.',
  },
];

const plans = [
  {
    name: 'Starter',
    price: '$79',
    description: 'For solo dental clinics establishing a proactive Google review presence.',
    features: ['1 Practice Location', '50 AI Response Drafts / mo', '100 Review Requests / mo', '3 Team Members', 'Google OAuth 2.0 Integration'],
  },
  {
    name: 'Growth',
    price: '$149',
    description: 'For busy clinics needing higher volume and multi-location management.',
    features: ['Up to 5 Locations', '250 AI Response Drafts / mo', '500 Review Requests / mo', '10 Team Members', 'Automated Periodic Sync', 'Priority Support'],
    featured: true,
  },
  {
    name: 'Agency / Network',
    price: '$299',
    description: 'For dental networks and multi-clinic practices managing unified operations.',
    features: ['Up to 50 Locations', '1,000 AI Response Drafts / mo', '5,000 Review Requests / mo', '50 Team Members', 'Role-Based Access Control', 'Dedicated Onboarding'],
  },
];

const faqs = [
  {
    q: 'How does ReviewPilot connect with Google Business Profile?',
    a: 'We use Google\'s official Business Profile APIs and OAuth 2.0. We never ask for or store your Google password, and you can disconnect or reconnect your profile anytime in Settings.',
  },
  {
    q: 'Are responses published automatically or reviewed first?',
    a: 'You remain in full control. The AI generates draft suggestions designed with healthcare privacy guidelines in mind, and your team reviews, edits, and approves every response before publication.',
  },
  {
    q: 'Does ReviewPilot filter or gate negative reviews?',
    a: 'No. ReviewPilot strictly adheres to Google\'s anti-gating policies. All patient review invitations provide a direct, unbiased link to leave feedback on Google.',
  },
  {
    q: 'How does ReviewPilot protect patient privacy?',
    a: 'ReviewPilot is designed with healthcare privacy and security considerations. Our AI system is explicitly instructed never to confirm patient status, cite medical procedures, or disclose sensitive personal information.',
  },
];

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const observerCallback = (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    };

    const observer = new IntersectionObserver(observerCallback, {
      root: null,
      threshold: 0.1,
      rootMargin: '0px 0px -40px 0px',
    });

    const elements = document.querySelectorAll('.fade-in-section');
    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-screen bg-[#F7FAFD] text-[#1A2B3C] selection:bg-[#0FB5A6]/20 selection:text-[#0FB5A6] dark:bg-[#0D1117] dark:text-[#F0F6FC]">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-[#F7FAFD]/90 backdrop-blur-xl dark:border-slate-800 dark:bg-[#0D1117]/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0FB5A6] text-lg font-bold text-white shadow-lg shadow-[#0FB5A6]/20">
              R
            </div>
            <div className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              ReviewPilot
            </div>
          </div>

          <nav className="hidden items-center gap-8 text-sm text-slate-600 dark:text-slate-300 md:flex">
            {navItems.map((item) => (
              <a key={item.label} href={item.href} className="transition hover:text-[#0FB5A6]">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle className="h-10 w-10" />
            <Link
              href="/login"
              className="inline-flex rounded-full px-2 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 sm:px-4"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="btn-gold-gradient hidden rounded-full px-5 py-2.5 text-xs font-extrabold shadow-lg sm:inline-flex"
            >
              Start Free Trial
            </Link>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 md:hidden"
              onClick={() => setMenuOpen((open) => !open)}
            >
              ☰
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 md:hidden">
            <nav className="flex flex-col gap-3 text-base font-medium text-slate-700 dark:text-slate-200">
              {navItems.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {item.label}
                </a>
              ))}
              <Link
                href="/register"
                className="btn-gold-gradient mt-2 min-h-11 rounded-full px-5 py-3 text-center text-xs font-extrabold shadow-lg"
              >
                Start Free Trial
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section className="hero-gradient-mesh relative overflow-hidden py-16 sm:py-24 lg:py-28">
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-medium text-slate-100 backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-[#0FB5A6]" />
              Designed with healthcare privacy and security considerations
            </div>

            <h1 className="text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl max-w-3xl mx-auto leading-tight">
              Manage your dental practice reviews with <span className="gold-text-gradient">confidence.</span>
            </h1>

            <p className="mt-6 max-w-xl mx-auto text-sm leading-6 text-slate-200 sm:text-base sm:leading-7">
              One unified dashboard to collect genuine patient feedback, generate AI-assisted response drafts, and publish approved replies directly to Google Business Profile.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/register"
                className="btn-gold-gradient w-full sm:w-auto min-h-12 rounded-full px-8 py-3.5 text-center text-sm font-extrabold shadow-xl"
              >
                Get Started with Your Practice →
              </Link>
              <Link
                href="#how-it-works"
                className="w-full sm:w-auto min-h-12 rounded-full border border-white/20 bg-white/5 px-6 py-3.5 text-center text-xs font-semibold text-white hover:bg-white/10"
              >
                See How It Works
              </Link>
            </div>
          </div>
        </section>

        {/* Problem & Solution */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900/75">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-500">The Challenge</p>
              <h2 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                Dental teams spend too much time managing reviews manually.
              </h2>
              <ul className="mt-6 space-y-3.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <li>• Front-desk staff are overwhelmed by patient follow-ups and manual tasks.</li>
                <li>• Drafting compliant, polite responses to reviews takes valuable clinical time.</li>
                <li>• Negative feedback often sits unanswered on Google, impacting prospective patients.</li>
              </ul>
            </div>

            <div className="rounded-3xl border border-[#0FB5A6]/30 bg-[#ECFFFB] p-6 sm:p-8 shadow-sm dark:border-[#0FB5A6]/40 dark:bg-[#0B1F25]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0FB5A6]">The ReviewPilot Solution</p>
              <h2 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                Automated workflows where you stay in complete control.
              </h2>
              <ul className="mt-6 space-y-3.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                <li>• Send compliant, unbiased review invitations to patients via email or SMS.</li>
                <li>• Generate healthcare-safe response suggestions with your preferred tone.</li>
                <li>• Publish verified replies straight to Google Maps with a single click.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0FB5A6]">Core Capabilities</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 dark:text-white">
              Built specifically for modern dental clinics
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featureCards.map((feat) => (
              <div
                key={feat.title}
                className="p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-sm hover:shadow transition-shadow"
              >
                <div className="h-10 w-10 rounded-2xl bg-[#0FB5A6]/10 text-[#0FB5A6] flex items-center justify-center font-bold text-lg mb-4">
                  ✦
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{feat.title}</h3>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {feat.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 bg-slate-50/50 dark:bg-slate-900/30 rounded-3xl border border-slate-200/60 dark:border-slate-800/60 my-10">
          <div className="text-center max-w-xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0FB5A6]">Workflow</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 dark:text-white">
              Simple 3-step reputation workflow
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {steps.map((st, idx) => (
              <div
                key={st.title}
                className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22]"
              >
                <div className="h-10 w-10 rounded-2xl bg-[#0FB5A6]/10 text-[#0FB5A6] font-bold text-base flex items-center justify-center mb-4">
                  0{idx + 1}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{st.title}</h3>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {st.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0FB5A6]">Transparent Plans</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 dark:text-white">
              Invest in your practice reputation
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              All plans include real Google OAuth integration and full team access.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {plans.map((p) => (
              <div
                key={p.name}
                className={`p-8 rounded-3xl border flex flex-col justify-between ${
                  p.featured
                    ? 'border-[#0FB5A6] bg-[#ECFFFB] dark:bg-[#0B1F25] shadow-xl shadow-[#0FB5A6]/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{p.name}</h3>
                    {p.featured && <span className="rounded-full bg-[#0FB5A6] px-2.5 py-1 text-xs font-semibold text-white">Popular</span>}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-black text-slate-900 dark:text-white">{p.price}</span>
                    <span className="text-xs text-slate-500">/ month</span>
                  </div>
                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{p.description}</p>
                  <ul className="mt-6 space-y-2.5 text-xs text-slate-700 dark:text-slate-300 border-t border-slate-200/60 dark:border-slate-800 pt-4">
                    {p.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="text-[#0FB5A6] font-bold">✓</span>
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <Link
                    href="/register"
                    className={`block w-full py-3 rounded-full text-center text-xs font-bold transition-all ${
                      p.featured
                        ? 'btn-gold-gradient shadow-lg'
                        : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    Select {p.name}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0FB5A6]">Frequently Asked Questions</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Everything you need to know
            </h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, i) => (
              <details
                key={i}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22]"
                open={i === 0}
              >
                <summary className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white cursor-pointer list-none flex items-center justify-between">
                  <span>{faq.q}</span>
                  <span className="text-slate-400">▾</span>
                </summary>
                <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-[#0A2540] p-8 sm:p-12 text-center text-white shadow-2xl">
            <h2 className="text-2xl sm:text-3xl font-black">
              Ready to streamline your practice reviews?
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-slate-300 max-w-lg mx-auto">
              Set up your practice workspace in under 5 minutes with our step-by-step onboarding wizard.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/register"
                className="btn-gold-gradient w-full sm:w-auto px-8 py-3 rounded-full text-xs font-extrabold shadow-lg"
              >
                Get Started for Free
              </Link>
              <Link
                href="/login"
                className="w-full sm:w-auto px-6 py-3 rounded-full border border-white/20 bg-white/5 text-xs font-semibold hover:bg-white/10"
              >
                Sign In to Existing Account
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D1117] py-8 text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-lg bg-[#0FB5A6] text-white flex items-center justify-center font-bold text-xs">
              R
            </div>
            <span className="font-bold text-slate-800 dark:text-slate-200">ReviewPilot</span>
            <span>— Practice Reputation Management</span>
          </div>
          <p>© {new Date().getFullYear()} ReviewPilot. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
