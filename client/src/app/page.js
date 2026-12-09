"use client";

import Link from 'next/link';
import Image from 'next/image';
import practicePhoto from '../../public/practice-interior.jpg';
import { useState } from 'react';
import './landing.css';
import './practice.css';
import ThemeToggle from '../components/ThemeToggle';
import BrandLogo from '../components/BrandLogo';
import { MailIcon, EditIcon, ChartIcon, CheckIcon } from '../components/ui/Icons';

const navItems = [
  { label: 'Platform', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
];

const featureCards = [
  {
    title: 'Invite honest feedback',
    description: 'Send a review invitation by email or text so patients can share their experience in their own words.',
    Icon: MailIcon,
  },
  {
    title: 'Write a reply',
    description: 'Start with a suggested reply, adjust the wording, and save a draft for a teammate.',
    Icon: EditIcon,
  },
  {
    title: 'Follow the conversation',
    description: 'Answer questions in live chat and check how your practice’s Google ratings change over time.',
    Icon: ChartIcon,
  },
  {
    title: 'Reply on Google',
    description: 'Sync reviews and publish approved replies in one place.',
    Icon: CheckIcon,
  },
];

const steps = [
  {
    title: 'Bring your reviews in',
    description: 'Securely link your Google Business Profile.',
  },
  {
    title: 'Find the right words',
    description: 'Try a tone in the example inbox. In your workspace, you can edit every word of the suggested reply.',
  },
  {
    title: 'Publish when you’re ready',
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
    q: 'How does ReviewGrin connect with Google Business Profile?',
    a: 'We use Google\'s official Business Profile APIs and OAuth 2.0. We never ask for or store your Google password, and you can disconnect or reconnect your profile anytime in Settings.',
  },
  {
    q: 'Are responses published automatically or reviewed first?',
    a: 'A suggested reply starts as a draft. Your team can edit it, save it for later, or publish it to Google.',
  },
  {
    q: 'Does ReviewGrin filter or gate negative reviews?',
    a: 'Patients can follow the invitation link without answering a rating question first. Positive and critical feedback follow the same path.',
  },
  {
    q: 'How does ReviewGrin protect patient privacy?',
    a: 'ReviewGrin is designed with healthcare privacy and security considerations. Our AI system is explicitly instructed never to confirm patient status, cite medical procedures, or disclose sensitive personal information.',
  },
];

const sampleReplies = {
  Warm: 'What a lovely note to read. Thank you for taking the time to share these kind words with our team!',
  Brief: 'Thank you for the kind feedback. Our team appreciates it!',
  Professional: 'Thank you for sharing your feedback. We appreciate your thoughtful comments about our team.',
};

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);

  const [tone, setTone] = useState('Warm');

  return (
    <div className="practice-site min-h-screen bg-[#F4F2EA] text-[#21372F] selection:bg-[#D8F47A]/50 selection:text-[#0A5148] dark:bg-[#0D1714] dark:text-[#F0F4E9]">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-[#dfe5da] bg-[#F4F2EA]/90 backdrop-blur-xl dark:border-slate-800 dark:bg-[#0D1714]/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 sm:gap-3">
            <BrandLogo size={38} />
            <div className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              ReviewGrin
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
              href="/register?account=provider"
              className="btn-reviewgrin hidden rounded-full px-5 py-2.5 text-xs font-extrabold sm:inline-flex"
            >
              Start Free Trial
            </Link>
            <button
              type="button"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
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
                href="/register?account=provider"
                className="btn-reviewgrin mt-2 min-h-11 rounded-full px-5 py-3 text-center text-xs font-extrabold"
              >
                Start Free Trial
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section className="practice-hero">
          <div className="practice-hero-inner">
            <div className="hero-copy">
              <div className="hero-eyebrow mb-6 inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em]">
                <span className="hero-eyebrow-mark" />
                Review management for dental teams
              </div>

              <h1 className="hero-headline max-w-2xl text-5xl font-semibold leading-[0.98] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
                After the visit,
                <br />
                <span>keep listening.</span>
              </h1>

              <p className="hero-intro mt-6 max-w-lg text-sm leading-7 sm:text-base">
                Invite patients to leave a Google review, see who’s waiting for a reply, and give each response a final read before it goes live.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/register?account=provider"
                  className="btn-reviewgrin inline-flex min-h-12 items-center justify-center rounded-full px-7 py-3 text-center text-sm font-extrabold"
                >
                  Start your free trial <span aria-hidden="true" className="ml-2">↗</span>
                </Link>
                <Link
                  href="#pricing"
                  className="btn-outline-reviewgrin inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 text-center text-sm font-semibold"
                >
                  Find your plan
                </Link>
              </div>

            </div>

            <figure className="practice-photo">
              <Image src={practicePhoto} alt="A sunlit dental treatment room with a turquoise chair" preload sizes="(max-width: 760px) 100vw, (max-width: 1280px) 50vw, 600px" />
              <figcaption className="photo-caption">
                <div className="photo-caption-meta">
                  <span>Sample patient review</span>
                  <span aria-label="5 out of 5 stars">★★★★★</span>
                </div>
                <blockquote>“The team made me feel at ease from the moment I walked in.”</blockquote>
                <a href="#how-it-works" className="photo-link">Try the review inbox <span aria-hidden="true">→</span></a>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="practice-features practice-section">
          <div className="text-center max-w-xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0FB5A6]">The front desk</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 dark:text-white">
              One place for the work between visits.
            </h2>
          </div>

          <div className="feature-directory">
            {featureCards.map((feat) => {
              const Icon = feat.Icon;
              return (
                <div
                  key={feat.title}
                  className="hover-lift p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-sm"
                >
                  <div className="h-10 w-10 rounded-xl bg-[#0FB5A6]/10 text-[#0FB5A6] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="practice-workflow practice-section">
          <div className="text-center max-w-xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0FB5A6]">How it works</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 dark:text-white">
              A reply, from start to finish.
            </h2>
          </div>

          <div className="workflow-columns">
          <div className="workflow-steps">
            {steps.map((st, idx) => (
              <div
                key={st.title}
                className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22]"
              >
                <div className="h-10 w-10 rounded-2xl bg-[#0FB5A6]/10 text-[#0FB5A6] font-bold text-base flex items-center justify-center mb-4">
                  0{idx + 1}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{st.title}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {st.description}
                </p>
              </div>
            ))}
          </div>
            <section aria-labelledby="sample-title" className="review-preview">
              <div className="preview-heading">
                <span id="sample-title">Inside the review inbox</span>
                <span>Sample review</span>
              </div>
              <div className="preview-body">
                <div className="flex items-center gap-3">
                  <span className="preview-avatar" aria-hidden="true">JD</span>
                  <div><strong>Jamie D.</strong><p className="preview-stars" aria-label="5 out of 5 stars">★★★★★</p></div>
                </div>
                <blockquote>“The team made me feel at ease from the moment I walked in. Thank you for being so kind!”</blockquote>
                <div className="preview-draft">
                  <h2>Suggested reply</h2>
                  <p aria-live="polite">{sampleReplies[tone]}</p>
                  <fieldset>
                    <legend>Try a different tone</legend>
                    <div className="flex flex-wrap gap-2">
                      {Object.keys(sampleReplies).map((option) => (
                        <button type="button" key={option} aria-pressed={option === tone} onClick={() => setTone(option)}>{option}</button>
                      ))}
                    </div>
                  </fieldset>
                </div>
              </div>
            </section>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0FB5A6]">Pricing</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 dark:text-white">
              Choose a plan for your practice
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              Every plan includes a Google Business Profile connection. Choose based on your locations, team size, and monthly review volume.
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
                    {p.featured && <span className="rounded-full bg-[#0FB5A6] px-2.5 py-1 text-xs font-semibold text-white">For growing teams</span>}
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
                    href="/register?account=provider"
                    className={`block w-full py-3 rounded-full text-center text-xs font-bold transition-all ${
                      p.featured
                        ? 'btn-reviewgrin shadow-lg'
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
              Before you connect your practice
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
              Give your front desk a review inbox.
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-slate-300 max-w-lg mx-auto">
              Create your workspace, connect your Google Business Profile, and invite your team.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/register?account=provider"
                className="btn-reviewgrin w-full sm:w-auto px-8 py-3 rounded-full text-xs font-extrabold"
              >
                Start your free trial
              </Link>
              <Link
                href="/login"
                className="w-full sm:w-auto px-6 py-3 rounded-full border border-white/20 bg-white/5 text-xs font-semibold hover:bg-white/10"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#dfe5da] bg-[#F4F2EA] dark:border-slate-800 dark:bg-[#0D1714] py-8 text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <BrandLogo size={26} />
            <span className="font-bold text-slate-800 dark:text-slate-200">ReviewGrin</span>
            <span>— Practice Reputation Management</span>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-5 font-medium">
            <Link href="/#faq" className="hover:text-[#0FB5A6]">FAQ</Link>
            <Link href="/privacy" prefetch={true} className="hover:text-[#0FB5A6]">Privacy Policy</Link>
            <Link href="/terms" prefetch={true} className="hover:text-[#0FB5A6]">Terms &amp; Conditions</Link>
            <Link href="/login" prefetch={true} className="hover:text-[#0FB5A6]">Sign in</Link>
          </nav>
          <p>© {new Date().getFullYear()} ReviewGrin. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
