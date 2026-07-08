// Renders a WorkspaceReport payload (STAGE2_SPEC.md #4 — one function on the
// backend, "consumed by three surfaces: agency report page, portal report,
// and report.html"). This component is the frontend mirror of that idea:
// one render path shared by app/(app)/workspace/report/page.tsx and
// app/portal/report/page.tsx so the two surfaces never drift.

import type { WorkspaceReport } from "@/lib/types";
import { ClassificationBadge } from "@/components/StatusBadge";

export default function ReportView({ report }: { report: WorkspaceReport }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="Shipped" value={report.content.shipped} />
        <StatCard label="Approved" value={report.content.approved} />
        <StatCard label="Rejected" value={report.content.rejected} />
      </div>
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="Emails sent" value={report.outreach.sent} />
        <StatCard label="Replies" value={report.outreach.replies} />
        <StatCard label="Interested" value={report.outreach.interested} />
      </div>

      <div className="card p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Published this month
        </h2>
        {report.published_urls.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing published yet.</p>
        ) : (
          <ul className="space-y-2">
            {report.published_urls.map((url) => (
              <li key={url}>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-sm text-brand hover:underline"
                >
                  {url}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Classified replies
        </h2>
        {report.outreach.classified_replies.length === 0 ? (
          <p className="text-sm text-slate-500">No replies this month.</p>
        ) : (
          <div className="space-y-3">
            {report.outreach.classified_replies.map((msg) => (
              <div key={msg.id} className="rounded-lg border border-base-700 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <ClassificationBadge classification={msg.classification} />
                  <span className="text-xs text-slate-500">
                    {msg.sent_at ? new Date(msg.sent_at).toLocaleDateString() : ""}
                  </span>
                </div>
                {msg.subject && <p className="mb-1 text-sm font-medium text-slate-200">{msg.subject}</p>}
                <p className="whitespace-pre-wrap text-sm text-slate-400">{msg.body}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="card p-4 text-center sm:p-5">
      <p className="text-2xl font-semibold text-white sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs text-slate-400 sm:text-sm">{label}</p>
    </div>
  );
}
