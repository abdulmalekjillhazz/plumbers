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
    description: 'Invite every patient to share honest, unbiased feedback.',
  },
  {
    title: 'AI Response Copilot',
    description: 'Draft privacy-aware replies. Your team edits and approves.',
  },
  {
    title: 'Multi-Tenant Reputation Hub',
    description: 'Track ratings, sentiment, and reply rates at a glance.',
  },
  {
    title: 'Direct Google Publishing',
    description: 'Sync reviews and publish approved replies in one place.',
  },
];

const steps = [
  {
    title: 'Connect',
    description: 'Securely link your Google Business Profile.',
  },
  {
    title: 'Draft with AI',
    description: 'Get a thoughtful draft in your practice voice.',
  },
  {
    title: 'Approve & Publish',
    description: 'Edit, approve, and publish when you are ready.',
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
    <div className="min-h-screen bg-[#F4F2EA] text-[#21372F] selection:bg-[#D8F47A]/50 selection:text-[#0A5148] dark:bg-[#0D1714] dark:text-[#F0F4E9]">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-[#dfe5da] bg-[#F4F2EA]/90 backdrop-blur-xl dark:border-slate-800 dark:bg-[#0D1714]/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0A5148] text-lg font-bold text-[#D8F47A] shadow-lg shadow-[#0A5148]/20">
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
              className="btn-reviewpilot hidden rounded-full px-5 py-2.5 text-xs font-extrabold sm:inline-flex"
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
                className="btn-reviewpilot mt-2 min-h-11 rounded-full px-5 py-3 text-center text-xs font-extrabold"
              >
                Start Free Trial
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section className="hero-gradient-mesh hero-editorial relative overflow-hidden py-14 sm:py-20 lg:py-24">
          <div className="hero-grid-lines" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-8 lg:px-8">
            <div className="hero-copy">
              <div className="hero-eyebrow mb-6 inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em]">
                <span className="hero-eyebrow-mark" />
                MADE FOR DENTAL PRACTICES
              </div>

              <h1 className="hero-headline max-w-2xl text-5xl font-semibold leading-[0.98] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
                Let your care
                <br />
                <span>be heard.</span>
              </h1>

              <p className="hero-intro mt-6 max-w-lg text-sm leading-7 sm:text-base">
                Every review deserves a thoughtful reply. Bring feedback, privacy-aware drafts, and team approval into one calm workspace.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/register"
                  className="btn-reviewpilot inline-flex min-h-12 items-center justify-center rounded-full px-7 py-3 text-center text-sm font-extrabold"
                >
                  Start your free trial <span aria-hidden="true" className="ml-2">↗</span>
                </Link>
                <Link
                  href="#pricing"
                  className="btn-outline-reviewpilot inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 text-center text-sm font-semibold"
                >
                  Find your plan
                </Link>
              </div>

              <div className="hero-proof-row mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-medium">
                <span><span aria-hidden="true" className="mr-1.5">↗</span>Human-approved replies</span>
                <span><span aria-hidden="true" className="mr-1.5">↗</span>Official Google connection</span>
              </div>
            </div>

            <div className="hero-art" aria-hidden="true">
              <div className="hero-art-grid" />
              <div className="hero-art-disc" />
              <svg className="hero-tooth" viewBox="0 0 520 520" fill="none">
                <defs>
                  <linearGradient id="toothBody" x1="112" y1="94" x2="393" y2="407" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFFFFF" />
                    <stop offset=".45" stopColor="#E8F4E9" />
                    <stop offset=".76" stopColor="#B9D9CF" />
                    <stop offset="1" stopColor="#6DA99A" />
                  </linearGradient>
                  <linearGradient id="toothEdge" x1="150" y1="130" x2="365" y2="386" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFFFFF" stopOpacity=".92" />
                    <stop offset="1" stopColor="#8EB9AD" stopOpacity=".2" />
                  </linearGradient>
                  <linearGradient id="toothMesh" x1="108" y1="176" x2="410" y2="330" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#56B6A2" stopOpacity=".04" />
                    <stop offset=".55" stopColor="#287E72" stopOpacity=".32" />
                    <stop offset="1" stopColor="#24695F" stopOpacity=".04" />
                  </linearGradient>
                  <filter id="toothShadow" x="30" y="28" width="460" height="470" filterUnits="userSpaceOnUse">
                    <feGaussianBlur stdDeviation="20" />
                  </filter>
                  <clipPath id="toothClip">
                    <path d="M260 74C229 54 189 61 162 78C136 95 108 101 81 89C47 73 20 94 23 132c3 44 24 79 38 119 12 35 20 80 35 116 11 28 23 44 40 44 20 0 30-30 43-65 13-35 25-65 47-65s34 30 47 65c13 35 23 65 43 65 17 0 29-16 40-44 15-36 23-81 35-116 14-40 35-75 38-119 3-38-24-59-58-43-27 12-55 6-81-11-27-17-67-24-98-4z" />
                  </clipPath>
                </defs>
                <ellipse cx="260" cy="442" rx="145" ry="25" fill="#184D45" fillOpacity=".28" filter="url(#toothShadow)" />
                <g transform="translate(34 6) rotate(-8 260 260)">
                  <path
                    d="M260 74C229 54 189 61 162 78C136 95 108 101 81 89C47 73 20 94 23 132c3 44 24 79 38 119 12 35 20 80 35 116 11 28 23 44 40 44 20 0 30-30 43-65 13-35 25-65 47-65s34 30 47 65c13 35 23 65 43 65 17 0 29-16 40-44 15-36 23-81 35-116 14-40 35-75 38-119 3-38-24-59-58-43-27 12-55 6-81-11-27-17-67-24-98-4z"
                    fill="url(#toothBody)"
                    stroke="url(#toothEdge)"
                    strokeWidth="3"
                  />
                  <g clipPath="url(#toothClip)">
                    <path d="M76 171c86 48 231 48 374-4M57 208c99 56 251 54 414-8M48 247c111 55 274 49 434-13M59 286c117 46 267 37 403-20M76 325c107 35 243 28 361-24M99 361c90 23 201 17 313-24" stroke="url(#toothMesh)" strokeWidth="1.5" />
                    <path d="M126 93c-22 78-14 189 14 287M173 76c-14 99-2 218 26 327M222 70c-4 108 11 223 37 341M272 70c9 99 24 210 50 326M320 83c23 88 42 193 57 294" stroke="url(#toothMesh)" strokeWidth="1.3" />
                  </g>
                  <path d="M169 112c-29 6-47 25-51 55-2 15 1 30 8 43" stroke="#fff" strokeOpacity=".8" strokeWidth="9" strokeLinecap="round" />
                  <path d="M355 117c19 10 29 27 29 47 0 10-2 19-6 28" stroke="#fff" strokeOpacity=".43" strokeWidth="6" strokeLinecap="round" />
                </g>
              </svg>
              <div className="hero-review-seal">
                <span className="hero-seal-stars">★★★★★</span>
                <span className="hero-seal-rule" />
                <strong>Kind words,</strong>
                <strong>answered with care.</strong>
              </div>
              <div className="hero-art-index">REVIEWPILOT <span>/</span> 01</div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="hero-benefit-strip grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="hero-benefit"><span>01</span><strong>Collect honest feedback</strong></div>
            <div className="hero-benefit"><span>02</span><strong>Draft with confidence</strong></div>
            <div className="hero-benefit"><span>03</span><strong>Publish on your terms</strong></div>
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
                className="hover-lift p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-sm"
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
                className={`pricing-plan p-8 rounded-3xl border flex flex-col justify-between ${
                  p.featured
                    ? 'pricing-plan-featured border-[#0FB5A6] bg-[#ECFFFB] dark:bg-[#0B1F25] shadow-xl shadow-[#0FB5A6]/10'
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
                        ? 'btn-reviewpilot shadow-lg'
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
          <div className="rounded-3xl bg-[#173B33] p-8 sm:p-12 text-center text-white shadow-2xl">
            <h2 className="text-2xl sm:text-3xl font-black">
              Ready to streamline your practice reviews?
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-slate-300 max-w-lg mx-auto">
              Set up your practice workspace in under 5 minutes with our step-by-step onboarding wizard.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/register"
                className="btn-reviewpilot w-full sm:w-auto px-8 py-3 rounded-full text-xs font-extrabold"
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
      <footer className="border-t border-[#dfe5da] bg-[#F4F2EA] dark:border-slate-800 dark:bg-[#0D1714] py-8 text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-lg bg-[#0A5148] text-[#D8F47A] flex items-center justify-center font-bold text-xs">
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
