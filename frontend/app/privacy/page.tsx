import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-base-950 bg-grid-fade text-slate-200">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 text-white font-bold">
            M
          </div>
          <span className="text-lg font-semibold text-white">Momentum</span>
        </Link>
        <Link href="/" className="text-sm text-slate-400 hover:text-slate-200">
          Back home
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-24">
        <div className="mb-8 rounded-lg border border-signal-amber/30 bg-signal-amber/10 px-4 py-3 text-sm text-signal-amber">
          This is a template. Have a lawyer review before relying on it for a real
          launch. Not legal advice.
        </div>

        <h1 className="mb-8 text-3xl font-semibold text-white">Privacy Policy</h1>

        <div className="space-y-6 text-sm leading-relaxed text-slate-400">
          <p>Last updated: placeholder date — replace before publishing.</p>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">1. Information we collect</h2>
            <p>
              We collect account information you provide (name, email), content and
              outreach data you create in the product, and contact information you
              import (audience lists, campaign contacts).
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">2. How we use information</h2>
            <p>
              We use this information to operate the Service — generating content,
              sending outreach on your behalf through your configured sending domain,
              and producing reports and analytics for your organization.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">3. Sharing</h2>
            <p>
              We do not sell your data. We share data with third-party providers only as
              needed to operate the Service (e.g. email delivery, hosting, AI generation
              providers), and only for that purpose.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">4. Data retention</h2>
            <p>
              We retain your data for as long as your organization exists. Deleting your
              organization removes associated workspaces, content, contacts, and
              outreach records; your user account itself is retained in case you join or
              create another organization later.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">5. Your choices</h2>
            <p>
              You can export your audience and campaign data as CSV at any time, and
              delete your organization from Settings. Contacts can unsubscribe from
              outreach via the link included in every email.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">6. Security</h2>
            <p>
              We use industry-standard measures to protect your data, but no system is
              perfectly secure — use a strong, unique password for your account.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">7. Changes to this policy</h2>
            <p>
              We may update this policy from time to time. Continued use of the Service
              after changes constitutes acceptance of the revised policy.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">8. Contact</h2>
            <p>Questions about this policy? Contact the site owner directly.</p>
          </section>
        </div>
      </main>

      <footer className="border-t border-base-800 py-8 text-center text-xs text-slate-600">
        Momentum — a GTM engine for SaaS teams.
      </footer>
    </div>
  );
}
