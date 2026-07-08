"use client";

// Public, keyless lead-magnet page (STAGE3_SPEC #3). No auth, no Sidebar —
// standalone. Category is a light free-text field (server treats it as
// `str | None`, no fixed enum) with a couple of common suggestions via
// <datalist> for convenience — see ambiguity resolution note below.
//
// Ambiguity resolved: category free-text vs select. The gtm engine accepts
// any string server-side (GTMAuditIn.category: str | None), so a hard <select>
// would either need to invent a closed taxonomy not defined anywhere in the
// backend, or silently coerce free text. We use a text input with a
// <datalist> of common categories as a light nudge, not a hard constraint.

import { FormEvent, useState } from "react";
import Link from "next/link";
import { submitGtmAudit, ApiError } from "@/lib/api";
import { CURRENT_CHANNEL_OPTIONS, MRR_BAND_LABELS } from "@/lib/format";
import type { GtmAuditResponse, MrrBand } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import AuditPlanView from "@/components/AuditPlanView";

const CATEGORY_SUGGESTIONS = [
  "b2b_saas",
  "b2c",
  "marketplace",
  "service",
  "developer_tools",
  "ecommerce",
];

const MRR_BANDS = Object.keys(MRR_BAND_LABELS) as MrrBand[];

export default function AuditPage() {
  const [email, setEmail] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [category, setCategory] = useState("");
  const [channels, setChannels] = useState<string[]>([]);
  const [mrrBand, setMrrBand] = useState<MrrBand | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GtmAuditResponse | null>(null);

  function toggleChannel(c: string) {
    setChannels((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await submitGtmAudit({
        email,
        product_url: productUrl.trim() || undefined,
        category: category.trim() || undefined,
        current_channels: channels,
        mrr_band: mrrBand || undefined,
      });
      setResult(res);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setError("Too many requests — try again tomorrow.");
      } else {
        setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-base-950 bg-grid-fade text-slate-200">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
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

      <main className="mx-auto max-w-3xl px-6 pb-24">
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-semibold text-white sm:text-4xl">
            Get your free 90-day GTM audit
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-slate-400">
            Tell us a bit about your product. We&apos;ll build a tailored 90-day
            go-to-market plan — positioning, channel sequence, and a week-by-week
            action plan — free, no account needed.
          </p>
        </div>

        {!result ? (
          <div className="card p-6 sm:p-8">
            <ErrorBanner message={error} />
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="label" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  className="input"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="label" htmlFor="product_url">
                  Product URL
                </label>
                <input
                  id="product_url"
                  className="input"
                  placeholder="yourproduct.com"
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                />
              </div>

              <div>
                <label className="label" htmlFor="category">
                  Category
                </label>
                <input
                  id="category"
                  className="input"
                  list="category-suggestions"
                  placeholder="e.g. b2b_saas"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
                <datalist id="category-suggestions">
                  {CATEGORY_SUGGESTIONS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="label">Current channels</label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CURRENT_CHANNEL_OPTIONS.map((c) => (
                    <label
                      key={c}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                        channels.includes(c)
                          ? "border-accent-500 bg-accent-500/10 text-accent-400"
                          : "border-base-600 text-slate-400 hover:border-base-500"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={channels.includes(c)}
                        onChange={() => toggleChannel(c)}
                      />
                      {c}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="label" htmlFor="mrr_band">
                  Current MRR
                </label>
                <select
                  id="mrr_band"
                  className="input"
                  value={mrrBand}
                  onChange={(e) => setMrrBand(e.target.value as MrrBand)}
                >
                  <option value="">Prefer not to say</option>
                  {MRR_BANDS.map((b) => (
                    <option key={b} value={b}>
                      {MRR_BAND_LABELS[b]}
                    </option>
                  ))}
                </select>
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                {loading && <Spinner className="h-4 w-4" />}
                {loading ? "Building your plan..." : "Get my free GTM audit"}
              </button>
            </form>
          </div>
        ) : (
          <AuditPlanView result={result} />
        )}
      </main>

      <footer className="border-t border-base-800 py-8 text-center text-xs text-slate-600">
        Momentum — a GTM engine for SaaS teams.
      </footer>
    </div>
  );
}
