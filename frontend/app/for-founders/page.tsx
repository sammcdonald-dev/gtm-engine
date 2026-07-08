import Link from "next/link";

const FEATURES = [
  {
    title: "One audience, every product",
    body: "Every interested reply — from any workspace — lands in a single shared audience graph. Filter by tag or source product, then reach the whole list from any of your other launches.",
  },
  {
    title: "Cross-promo in one click",
    body: "Pick a source workspace's audience and a target workspace to promote, add an optional angle, and Momentum drafts the content and campaign for you — nothing sends until you approve it.",
  },
  {
    title: "Portfolio dashboard, not per-product silos",
    body: "See every workspace's trend lines side by side — content shipped, cost per asset, outreach replies, approval rate — plus a \"what's working / needs attention\" strip so you know where to spend your next hour.",
  },
  {
    title: "Ship a new idea without starting from zero",
    body: "New workspace, pick a template, and you inherit a posting cadence and a campaign skeleton — then borrow momentum from your existing audience on day one.",
  },
];

const STEPS = [
  { n: "01", title: "Run your first product like normal", body: "Content pipeline + outreach engine builds your audience automatically as replies come in." },
  { n: "02", title: "Launch your second product", body: "Spin up a new workspace, then cross-promote to the audience you already built." },
  { n: "03", title: "Watch the portfolio, not just one product", body: "The org dashboard tells you which workspace is compounding and which needs attention this week." },
];

export default function ForFoundersPage() {
  return (
    <div className="min-h-screen bg-base-950 bg-grid-fade text-slate-200">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 text-white font-bold">
            M
          </div>
          <span className="text-lg font-semibold text-white">Momentum</span>
        </Link>
        <nav className="flex items-center gap-3">
          <Link href="/for-agencies" className="btn-ghost hidden sm:inline-flex">
            For agencies
          </Link>
          <Link href="/pricing" className="btn-ghost">
            Pricing
          </Link>
          <Link href="/register" className="btn-primary">
            Start free
          </Link>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-6 pb-16 pt-12 text-center">
        <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-base-700 bg-base-900/60 px-4 py-1.5 text-xs font-medium text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-signal-green" />
          Built for founders running more than one product
        </div>
        <h1 className="text-balance text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
          Run a portfolio, not just a product.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-slate-400">
          Every product you launch builds a shared audience. Momentum lets you
          cross-promote between them, see the whole portfolio's health at a glance, and
          launch your next idea with a running start.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4">
          <Link href="/register" className="btn-primary px-6 py-3 text-base">
            Start free — no credit card
          </Link>
          <Link href="/audit" className="btn-secondary px-6 py-3 text-base">
            Get a free GTM audit
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-2">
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
          Compounding, not restarting, with every new product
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

      <section className="mx-auto max-w-3xl px-6 pb-28 text-center">
        <div className="card p-10">
          <h2 className="mb-3 text-2xl font-semibold text-white">
            Not sure where to start? Get a free 90-day plan first.
          </h2>
          <p className="mb-8 text-slate-400">
            No account needed — a tailored GTM plan in a couple of minutes.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link href="/audit" className="btn-primary px-6 py-3 text-base">
              Get my free GTM audit
            </Link>
            <Link href="/register" className="btn-secondary px-6 py-3 text-base">
              Start free
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-base-800 py-8 text-center text-xs text-slate-600">
        Momentum — a GTM engine for SaaS teams.
      </footer>
    </div>
  );
}
