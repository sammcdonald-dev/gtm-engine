// Send-run summary (STAGE2_SPEC.md #5): POST /campaigns/{id}/send now
// returns {queued, skipped_suppressed, deferred_cap} instead of a bare
// queued count, so the agency can see at a glance when the deliverability
// guardrails (suppression list, volume ramp) held sends back.

import type { SendRunSummary } from "@/lib/types";

export default function SendRunSummaryPanel({ summary }: { summary: SendRunSummary }) {
  const hasHeldBack = summary.skipped_suppressed > 0 || summary.deferred_cap > 0;

  return (
    <div
      className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
        hasHeldBack
          ? "border-signal-amber/30 bg-signal-amber/10"
          : "border-signal-green/30 bg-signal-green/10"
      }`}
    >
      <p className={hasHeldBack ? "text-signal-amber" : "text-signal-green"}>
        Queued {summary.queued} message{summary.queued === 1 ? "" : "s"}.
      </p>
      {hasHeldBack && (
        <ul className="mt-1.5 space-y-0.5 text-xs text-slate-400">
          {summary.skipped_suppressed > 0 && (
            <li>
              {summary.skipped_suppressed} skipped — suppressed (unsubscribed/bounced).
            </li>
          )}
          {summary.deferred_cap > 0 && (
            <li>{summary.deferred_cap} deferred — daily send cap reached, will retry tomorrow.</li>
          )}
        </ul>
      )}
    </div>
  );
}
