import PublicPageShell from "../../components/PublicPageShell";

export const metadata = {
  title: "Terms & Conditions — ReviewGrin",
  description:
    "Terms of Service governing access to ReviewGrin's Google review management, AI reply drafting, review invitations, and live chat platform.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PublicPageShell
      title="Terms & Conditions"
      subtitle="Please review these terms carefully before creating a ReviewGrin workspace or connecting your Google Business Profile."
      updatedAt="December 2026"
    >
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          1. Acceptance of Terms
        </h2>
        <p>
          By accessing or using ReviewGrin (https://reviewgrin.vercel.app), you agree to be bound
          by these Terms &amp; Conditions and our Privacy Policy. If you use the service on behalf
          of a clinic, agency, or business, you confirm that you have authority to bind that
          organization.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          2. Account Security &amp; Multi-Tenant Workspaces
        </h2>
        <p>
          You are responsible for safeguarding your login credentials and managing team member
          roles (Owner, Admin, Staff) within your organization. Each workspace is strictly isolated;
          attempting to access another organization&apos;s data or bypass access controls is
          prohibited.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          3. Ethical Review Invitations &amp; Google Policy Compliance
        </h2>
        <p>
          ReviewGrin does not support review gating or selective filtering of negative feedback.
          You agree to send review invitations only to genuine customers/patients and to comply with
          Google Business Profile policies and applicable anti-spam and healthcare privacy laws.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          4. AI-Generated Drafts &amp; Human Approval
        </h2>
        <p>
          AI-generated reply suggestions are provided strictly as drafts to assist your team. You
          are solely responsible for reviewing, editing, and approving any reply before publishing it
          to Google or sending messages in live chat.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          5. Subscriptions, Usage Limits &amp; Termination
        </h2>
        <p>
          Workspace features (active locations, monthly AI drafts, review invitations, and team
          seats) are governed by your active subscription plan (Starter, Growth, or Agency). We may
          suspend accounts involved in abuse, automated scraping, or unauthorized API access.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          6. Contact &amp; Support
        </h2>
        <p>
          For billing, legal, or technical support inquiries, reach us at{" "}
          <a
            href="mailto:helpline@abdulmalekweb.tech"
            className="font-semibold text-[#0FB5A6] hover:underline"
          >
            helpline@abdulmalekweb.tech
          </a>
          .
        </p>
      </section>
    </PublicPageShell>
  );
}
