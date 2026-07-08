// Pricing tiers mirror backend/app/plans.py PLANS exactly (verified against
// the actual file, not just spec prose): free = 1 workspace / 10 gens/mo, no
// client_portal/white_label; starter = 3 workspaces / 100 gens/mo,
// client_portal only; agency = 25 workspaces / 1000 gens/mo, client_portal +
// white_label. There is no public /plans endpoint (grepped
// backend/app/routers/ — confirmed), so these numbers are hardcoded here the
// same way OrganizationSettingsTab.tsx already hardcodes its own copy of the
// plan descriptions.
//
// Checkout-vs-register-redirect ambiguity resolution: POST /billing/checkout
// requires an authenticated org (CurrentOrg dependency), so a logged-out
// visitor can't hit real checkout directly from this page. Every tier's CTA
// therefore routes to /register (free) or /register?plan=<tier> (paid tiers)
// — the query param is a breadcrumb only, consumed by nothing today, but
// harmless to carry forward in case a future onboarding step reads it to
// pre-select a plan/checkout redirect once the user has an org.

import Link from "next/link";
import { PLAN_LABELS, PLAN_ORDER } from "@/lib/format";
import type { Plan } from "@/lib/types";

const PLAN_PRICE: Record<Plan, string> = {
  free: "$0",
  starter: "$49",
  agency: "$199",
};

const PLAN_TAGLINE: Record<Plan, string> = {
  free: "Try the full loop, no credit card.",
  starter: "For a small team running one product.",
  agency: "For agencies managing a full client portfolio.",
};

const PLAN_FEATURES: Record<Plan, string[]> = {
  free: ["1 workspace", "10 generations / month", "Content pipeline + outreach engine", "GTM strategy plans"],
  starter: [
    "3 workspaces",
    "100 generations / month",
    "Everything in Free",
    "Client portal (1 workspace)",
  ],
  agency: [
    "25 workspaces",
    "1,000 generations / month",
    "Everything in Starter",
    "Client portal for every workspace",
    "White-label branding",
  ],
};

export default function PricingPage() {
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
          <Link href="/login" className="btn-ghost">
            Sign in
          </Link>
          <Link href="/register" className="btn-primary">
            Start free
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        <div className="mb-12 text-center">
          <h1 className="text-3xl font-semibold text-white sm:text-4xl">
            Simple pricing, every stage
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-slate-400">
            Start free. Upgrade when you need more workspaces, more generations, or a
            client portal.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          {PLAN_ORDER.map((plan) => {
            const isFeatured = plan === "starter";
            return (
              <div
                key={plan}
                className={`card flex flex-col p-6 ${isFeatured ? "border-accent-500 shadow-glow" : ""}`}
              >
                {isFeatured && (
                  <span className="badge mb-4 w-fit bg-accent-500/15 text-accent-400">
                    Most popular
                  </span>
                )}
                <h2 className="text-lg font-semibold text-white">{PLAN_LABELS[plan]}</h2>
                <p className="mt-1 text-sm text-slate-500">{PLAN_TAGLINE[plan]}</p>
                <p className="mt-4 text-3xl font-semibold text-white">
                  {PLAN_PRICE[plan]}
                  <span className="text-sm font-normal text-slate-500">/mo</span>
                </p>
                <ul className="mt-6 flex-1 space-y-2.5">
                  {PLAN_FEATURES[plan].map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-slate-300">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.5}
                        className="mt-0.5 h-4 w-4 shrink-0 text-signal-green"
                      >
                        <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href={plan === "free" ? "/register" : `/register?plan=${plan}`}
                  className={`mt-6 w-full text-center ${isFeatured ? "btn-primary" : "btn-secondary"}`}
                >
                  {plan === "free" ? "Start free" : `Get ${PLAN_LABELS[plan]}`}
                </Link>
              </div>
            );
          })}
        </div>

        <p className="mt-10 text-center text-xs text-slate-600">
          Runs in mock-billing mode with zero API keys — every plan works out of the box
          for evaluation.
        </p>
      </main>

      <footer className="border-t border-base-800 py-8 text-center text-xs text-slate-600">
        Momentum — a GTM engine for SaaS teams.
      </footer>
    </div>
  );
}
