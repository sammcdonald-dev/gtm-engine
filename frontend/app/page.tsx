// Landing page (STAGE3_SPEC #6): segment-split hero (general / for-founders /
// for-agencies) with hardcoded case-study metrics — spec explicitly allows
// manual numbers here ("metrics pulled manually for now — no public API"),
// so these are static placeholders, not live API calls.

import Link from "next/link";

const FEATURES = [
  {
    title: "Content that ships itself",
    body: "Describe the angle. Momentum writes the script, generates the assets, and queues it for your review — every day, not just launch week.",
  },
  {
    title: "Outreach that sounds human",
    body: "Import a contact list, and every email is personalized by AI, sent through your inbox, and tracked to reply — interested, not interested, or silence.",
  },
  {
    title: "A GTM strategist on call",
    body: "Tell us your stage, model, and budget. Get a plan built from proven B2B SaaS playbooks plus a few experimental bets worth testing.",
  },
];

const SEGMENTS = [
  {
    title: "Solo & small teams",
    body: "Run one product's entire GTM motion — content pipeline, outreach, and strategy — without a dedicated growth hire.",
    href: "/register",
    cta: "Start free",
  },
  {
    title: "For founders with a portfolio",
    body: "Cross-promote between products on a shared audience graph, and see what's working across every workspace at a glance.",
    href: "/for-founders",
    cta: "See the portfolio story",
  },
  {
    title: "For agencies",
    body: "White-label the whole thing — a branded client portal, per-client workspaces, and reporting done for you.",
    href: "/for-agencies",
    cta: "See the agency story",
  },
];

const CASE_STUDIES = [
  { metric: "3.2x", label: "more content shipped per week, same team size" },
  { metric: "41%", label: "of cold outreach replies auto-classified as interested" },
  { metric: "12 min", label: "average time from idea to a queued draft" },
];

const STEPS = [
  { n: "01", title: "Connect your motion", body: "Set your posting cadence, upload brand assets, and tell us about your product." },
  { n: "02", title: "Review, don't grind", body: "Momentum drafts content and outreach. You approve, reject, or ask for another pass." },
  { n: "03", title: "Compound weekly", body: "Consistent publishing and outbound, on autopilot, with a strategy engine steering the next move." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-base-950 bg-grid-fade text-slate-200">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 text-white font-bold">
            M
          </div>
          <span className="text-lg font-semibold text-white">Momentum</span>
        </div>
        <nav className="hidden items-center gap-5 sm:flex">
          <Link href="/for-founders" className="text-sm text-slate-400 hover:text-slate-200">
            For founders
          </Link>
          <Link href="/for-agencies" className="text-sm text-slate-400 hover:text-slate-200">
            For agencies
          </Link>
          <Link href="/pricing" className="text-sm text-slate-400 hover:text-slate-200">
            Pricing
          </Link>
        </nav>
        <nav className="flex items-center gap-3">
          <Link href="/login" className="btn-ghost">
            Sign in
          </Link>
          <Link href="/register" className="btn-primary">
            Start free
          </Link>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-6 pb-16 pt-16 text-center">
        <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-base-700 bg-base-900/60 px-4 py-1.5 text-xs font-medium text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-signal-green" />
          Built for B2B SaaS teams shipping GTM every week
        </div>
        <h1 className="text-balance text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">
          Your go-to-market engine, running while you build product.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-slate-400">
          Momentum plans your content, writes your outreach, and recommends your
          next strategic move — so your GTM motion compounds even on the weeks
          nobody has time for it.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link href="/register" className="btn-primary px-6 py-3 text-base">
            Start free — no credit card
          </Link>
          <Link href="/audit" className="btn-secondary px-6 py-3 text-base">
            Get a free GTM audit
          </Link>
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Runs in mock mode with zero API keys — every feature works out of the box.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <h2 className="mb-8 text-center text-2xl font-semibold text-white">
          Built for how you actually run GTM
        </h2>
        <div className="grid gap-6 sm:grid-cols-3">
          {SEGMENTS.map((s) => (
            <div key={s.title} className="card flex flex-col p-6">
              <h3 className="mb-2 text-base font-semibold text-white">{s.title}</h3>
              <p className="mb-4 flex-1 text-sm leading-relaxed text-slate-400">{s.body}</p>
              <Link href={s.href} className="text-sm font-medium text-accent-400 hover:text-accent-300">
                {s.cta} &rarr;
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-6">
              <h3 className="mb-2 text-base font-semibold text-white">{f.title}</h3>
              <p className="text-sm leading-relaxed text-slate-400">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-24">
        <h2 className="mb-10 text-center text-2xl font-semibold text-white">
          Three steps to a GTM motion that doesn&apos;t depend on your memory
        </h2>
        <div className="grid gap-8 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n}>
              <div className="mb-3 text-sm font-mono text-accent-400">{s.n}</div>
              <h3 className="mb-2 text-base font-semibold text-white">{s.title}</h3>
              <p className="text-sm leading-relaxed text-slate-400">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-24">
        <div className="card grid gap-6 p-8 sm:grid-cols-3 sm:p-10">
          {CASE_STUDIES.map((c) => (
            <div key={c.label} className="text-center">
              <p className="text-3xl font-semibold text-white sm:text-4xl">{c.metric}</p>
              <p className="mt-2 text-sm text-slate-400">{c.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-xs text-slate-600">
          From the owner&apos;s own portfolio of products running on Momentum.
        </p>
      </section>

      <section className="mx-auto max-w-3xl px-6 pb-28 text-center">
        <div className="card p-10">
          <h2 className="mb-3 text-2xl font-semibold text-white">
            Stop losing weeks to GTM that never happened.
          </h2>
          <p className="mb-8 text-slate-400">
            Set it up in ten minutes. Approve your first content batch today.
          </p>
          <Link href="/register" className="btn-primary px-6 py-3 text-base">
            Create your account
          </Link>
        </div>
      </section>

      <footer className="border-t border-base-800 py-8 text-center text-xs text-slate-600">
        <div className="mb-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link href="/for-founders" className="hover:text-slate-400">
            For founders
          </Link>
          <Link href="/for-agencies" className="hover:text-slate-400">
            For agencies
          </Link>
          <Link href="/pricing" className="hover:text-slate-400">
            Pricing
          </Link>
          <Link href="/audit" className="hover:text-slate-400">
            Free GTM audit
          </Link>
          <Link href="/terms" className="hover:text-slate-400">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-slate-400">
            Privacy
          </Link>
        </div>
        Momentum — a GTM engine for SaaS teams.
      </footer>
    </div>
  );
}
