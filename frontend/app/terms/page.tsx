import Link from "next/link";

export default function TermsPage() {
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

        <h1 className="mb-8 text-3xl font-semibold text-white">Terms of Service</h1>

        <div className="space-y-6 text-sm leading-relaxed text-slate-400">
          <p>Last updated: placeholder date — replace before publishing.</p>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">1. Acceptance of terms</h2>
            <p>
              By creating an account or otherwise using Momentum (the &quot;Service&quot;), you
              agree to be bound by these Terms of Service. If you do not agree, do not use
              the Service.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">2. Accounts</h2>
            <p>
              You are responsible for maintaining the confidentiality of your account
              credentials and for all activity under your account. You must provide
              accurate information when registering.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">3. Acceptable use</h2>
            <p>
              You agree not to use the Service to send unsolicited or unlawful
              communications, to violate any applicable anti-spam or data-protection
              law, or to generate content that infringes third-party rights.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">4. Content and outreach</h2>
            <p>
              You retain ownership of content you create using the Service. You are
              solely responsible for the accuracy and legality of outreach campaigns
              sent through your connected sending domain.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">5. Billing</h2>
            <p>
              Paid plans are billed on a recurring basis until cancelled. Fees are
              non-refundable except where required by law.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">6. Termination</h2>
            <p>
              You may delete your organization at any time from Settings. We may suspend
              or terminate accounts that violate these terms.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">7. Disclaimer of warranties</h2>
            <p>
              The Service is provided &quot;as is&quot; without warranties of any kind, express or
              implied.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">8. Limitation of liability</h2>
            <p>
              To the maximum extent permitted by law, Momentum shall not be liable for
              any indirect, incidental, or consequential damages arising from your use
              of the Service.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">9. Changes to these terms</h2>
            <p>
              We may update these terms from time to time. Continued use of the Service
              after changes constitutes acceptance of the revised terms.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-slate-200">10. Contact</h2>
            <p>Questions about these terms? Contact the site owner directly.</p>
          </section>
        </div>
      </main>

      <footer className="border-t border-base-800 py-8 text-center text-xs text-slate-600">
        Momentum — a GTM engine for SaaS teams.
      </footer>
    </div>
  );
}
