import PublicPageShell from "../../components/PublicPageShell";

export const metadata = {
  title: "Privacy Policy — ReviewGrin",
  description:
    "How ReviewGrin collects, encrypts, uses, and protects your Google Business Profile data, review records, and live chat communications.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyPage() {
  return (
    <PublicPageShell
      title="Privacy Policy"
      subtitle="ReviewGrin is designed for service businesses and healthcare practices with strict tenant isolation, encrypted credentials, and transparent data practices."
      updatedAt="December 2026"
    >
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          1. Information We Collect
        </h2>
        <p>
          When you create a ReviewGrin account or connect a business workspace, we collect your name,
          email address, business/practice name, location details, and role within your organization.
          If you choose to connect Google Business Profile, we store OAuth tokens and synced location
          and review records necessary to display reviews and publish your approved replies.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          2. Google API Services User Data &amp; Limited Use
        </h2>
        <p>
          ReviewGrin&apos;s use and transfer of information received from Google APIs adheres to the
          Google API Services User Data Policy, including the Limited Use requirements. Specifically:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Google Sign-In scopes (<code>openid</code>, <code>email</code>, <code>profile</code>) are
            used solely to authenticate your ReviewGrin account.
          </li>
          <li>
            Google Business Profile scopes (<code>business.manage</code>) are used strictly to list
            your business locations, synchronize customer reviews, and publish replies you explicitly
            approve.
          </li>
          <li>
            Google OAuth access and refresh tokens are encrypted at rest using AES-256-GCM and are
            never exposed to client browsers or shared with third-party advertisers.
          </li>
          <li>
            We do not sell Google user data or use Google Workspace/Business Profile data to train
            general-purpose AI models.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          3. Healthcare Privacy Considerations
        </h2>
        <p>
          Our AI response drafting system includes explicit compliance guardrails instructing the AI
          never to confirm patient status, reference specific medical treatments or procedures, or
          disclose protected health information in public review replies. Every suggested reply starts
          as a draft for human review before publication.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          4. Live Chat, Encrypted Video Calls &amp; Cookies
        </h2>
        <p>
          Session authentication uses secure <code>HttpOnly</code> cookies (<code>rp_session</code>)
          and token verification. One-on-one live video calls use browser WebRTC with peer-to-peer
          DTLS-SRTP media encryption; call audio and video streams are not recorded or stored on our
          servers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          5. Data Retention, Disconnection &amp; Contact
        </h2>
        <p>
          Practice owners can disconnect their Google Business Profile anytime from Dashboard
          Settings, which revokes/clears stored Google tokens. To request account deletion or
          privacy assistance, contact{" "}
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
