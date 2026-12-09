import Link from "next/link";
import PublicPageShell from "../../components/PublicPageShell";

export const metadata = {
  title: "FAQ — ReviewGrin",
  description:
    "Answers to common questions about Google Business Profile integration, AI review replies, privacy compliance, live chat, and encrypted video calls.",
  alternates: { canonical: "/faq" },
};

const faqItems = [
  {
    q: "How does ReviewGrin connect with Google Business Profile?",
    a: "We use Google's official Business Profile APIs and OAuth 2.0. We never ask for or store your Google password. Access and refresh tokens are encrypted at rest with AES-256-GCM, and you can disconnect anytime in Dashboard Settings.",
  },
  {
    q: "Are AI replies published automatically or reviewed by our team first?",
    a: "Every AI-suggested reply starts as a local draft. Your team can edit, regenerate with a different tone, save, and publish to Google only when ready.",
  },
  {
    q: "Does ReviewGrin filter or gate negative reviews?",
    a: "No. ReviewGrin enforces unbiased review invitations—customers follow a direct Google review path regardless of their experience.",
  },
  {
    q: "How does ReviewGrin handle healthcare and customer privacy?",
    a: "ReviewGrin is built with healthcare privacy considerations. AI prompts forbid confirming patient status, mentioning procedures, or exposing personal health details in public review responses.",
  },
  {
    q: "How do Live Chat and Encrypted Video Calls work?",
    a: "Customers can discover listed services via AI Concierge and connect directly with your team in real-time chat. One-on-one video calls use peer-to-peer WebRTC with DTLS-SRTP encryption and a matching safety verification code.",
  },
  {
    q: "Can we manage multiple practice locations and team roles?",
    a: "Yes. Workspaces support multiple locations and Role-Based Access Control (Owner, Admin, Staff) with strict multi-tenant data isolation.",
  },
];

export default function FaqPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  return (
    <PublicPageShell
      title="Frequently Asked Questions"
      subtitle="Everything you need to know about connecting Google Business Profile, drafting safe AI replies, and converting leads with live chat."
      updatedAt="December 2026"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <div className="space-y-4">
        {faqItems.map((item) => (
          <details
            key={item.q}
            open
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1117] p-5"
          >
            <summary className="font-bold text-slate-900 dark:text-white cursor-pointer list-none">
              {item.q}
            </summary>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {item.a}
            </p>
          </details>
        ))}
      </div>

      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500">
          Still have questions? Email{" "}
          <a
            href="mailto:helpline@abdulmalekweb.tech"
            className="font-semibold text-[#0FB5A6] hover:underline"
          >
            helpline@abdulmalekweb.tech
          </a>
        </p>
        <Link
          href="/register"
          className="rounded-full bg-[#0FB5A6] px-5 py-2.5 text-xs font-bold text-white hover:opacity-90"
        >
          Create Free Account →
        </Link>
      </div>
    </PublicPageShell>
  );
}
