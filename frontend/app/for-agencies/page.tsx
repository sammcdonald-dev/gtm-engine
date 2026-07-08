import Link from "next/link";

const FEATURES = [
  {
    title: "One dashboard, every client",
    body: "Each client gets their own workspace — content cadence, outreach campaigns, and GTM plan kept fully separate, all run from your single org dashboard.",
  },
  {
    title: "White-labeled client portal",
    body: "Clients log in through a magic link to their own branded portal — your logo, your accent color, your subdomain — to review content, see published posts, and read their monthly report.",
  },
  {
    title: "Verified sending domains",
    body: "Per-workspace SMTP + SPF/DKIM verification keeps every client's outreach deliverable and out of spam, without you juggling a dozen separate tools.",
  },
  {
    title: "Monthly reports, done for you",
    body: "A shareable report.html per workspace per month — content shipped, outreach sent, replies, and what got published — ready to forward or embed in your own client update.",
  },
];

const STEPS = [
  { n: "01", title: "Create a client workspace", body: "Pick the Client / SMB template or start from scratch — seed a posting cadence and campaign skeleton in seconds." },
  { n: "02", title: "Invite your client to the portal", body: "Send a magic link. They review and comment on drafts without ever seeing your internal dashboard." },
  { n: "03", title: "Scale to your whole book of business", body: "Agency plan supports 25 workspaces — run every client's GTM motion from one place." },
];

export default function ForAgenciesPage() {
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
          <Link href="/for-founders" className="btn-ghost hidden sm:inline-flex">
            For founders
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
          Built for agencies running multiple client GTM motions
        </div>
        <h1 className="text-balance text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
          White-label GTM, run for every client from one place.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-slate-400">
          Stop rebuilding the same content-and-outreach stack for every client. Momentum
          gives each one a workspace, a branded portal, and a review loop — while you
          run the whole book from a single dashboard.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4">
          <Link href="/register" className="btn-primary px-6 py-3 text-base">
            Start free — no credit card
          </Link>
          <Link href="/pricing" className="btn-secondary px-6 py-3 text-base">
            See pricing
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
          From new client to first review in minutes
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
            Your clients get a portal. You get your time back.
          </h2>
          <p className="mb-8 text-slate-400">
            Agency plan: 25 workspaces, client portal + white-label branding included.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link href="/register" className="btn-primary px-6 py-3 text-base">
              Start free
            </Link>
            <Link href="/pricing" className="btn-secondary px-6 py-3 text-base">
              Compare plans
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
