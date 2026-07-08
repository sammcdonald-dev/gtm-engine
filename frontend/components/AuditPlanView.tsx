"use client";

// Renders a GtmAuditResponse (STAGE3_SPEC #3): positioning, quick wins,
// channel sequence, the 13-week accordion, KPIs, and share/CTA controls.
// Purely presentational — the /audit page owns the fetch + loading state.

import { useState } from "react";
import Link from "next/link";
import type { GtmAuditResponse } from "@/lib/types";
import WeeksAccordion from "./WeeksAccordion";

export default function AuditPlanView({ result }: { result: GtmAuditResponse }) {
  const { plan, share_url } = result;
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(share_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API can fail (permissions/insecure context) — non-fatal,
      // the share_url is also visible via the "View full plan" link.
    }
  }

  return (
    <div className="space-y-8">
      <div className="card p-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Positioning
        </h2>
        <p className="text-lg text-slate-100">{plan.positioning}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={handleCopy} className="btn-secondary">
          {copied ? "Copied!" : "Copy share link"}
        </button>
        <a href={share_url} target="_blank" rel="noreferrer" className="btn-secondary">
          View full plan &rarr;
        </a>
        <Link href="/register?from=audit" className="btn-primary">
          Start building this
        </Link>
      </div>

      {plan.quick_wins.length > 0 && (
        <div className="card p-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Quick wins
          </h2>
          <ul className="space-y-2">
            {plan.quick_wins.map((w, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-signal-green" />
                {w}
              </li>
            ))}
          </ul>
        </div>
      )}

      {plan.channel_sequence.length > 0 && (
        <div className="card p-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Channel sequence
          </h2>
          <div className="flex flex-wrap gap-2">
            {plan.channel_sequence.map((c) => (
              <span key={c} className="badge bg-accent-500/15 text-accent-400 capitalize">
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Your 90-day plan
        </h2>
        <WeeksAccordion weeks={plan.weeks} />
      </div>

      {plan.kpis.length > 0 && (
        <div className="card p-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            KPIs to watch
          </h2>
          <div className="flex flex-wrap gap-2">
            {plan.kpis.map((k) => (
              <span key={k} className="badge bg-base-800 text-slate-400 capitalize">
                {k}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="card p-8 text-center">
        <h2 className="mb-2 text-xl font-semibold text-white">Ready to run this plan?</h2>
        <p className="mb-5 text-sm text-slate-400">
          Momentum turns this into a working content + outreach pipeline in minutes.
        </p>
        <Link href="/register?from=audit" className="btn-primary px-6 py-3 text-base">
          Start building this
        </Link>
      </div>
    </div>
  );
}
