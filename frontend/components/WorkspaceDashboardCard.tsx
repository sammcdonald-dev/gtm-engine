"use client";

import { useRouter } from "next/navigation";
import { useWorkspace } from "@/lib/workspace-context";
import { WORKSPACE_KIND_LABELS, WORKSPACE_KIND_STYLES } from "@/lib/format";
import type { OrgDashboardEntry, WorkspaceMetrics } from "@/lib/types";
import Sparkline from "@/components/Sparkline";
import WoWArrow from "@/components/WoWArrow";

const CONTENT_STATUS_LABELS: Record<string, string> = {
  ready_for_review: "Ready for review",
  generating: "Generating",
  approved: "Approved",
  scheduled: "Scheduled",
  published: "Published",
  draft: "Draft",
  failed: "Failed",
  rejected: "Rejected",
};

export default function WorkspaceDashboardCard({
  entry,
  metrics,
}: {
  entry: OrgDashboardEntry;
  /** Optional per-workspace weekly series from GET /orgs/metrics — card renders without it while metrics are still loading. */
  metrics?: WorkspaceMetrics;
}) {
  const { workspace, stats } = entry;
  const { setActiveWorkspaceId } = useWorkspace();
  const router = useRouter();

  const contentEntries = Object.entries(stats.content_by_status).filter(([, count]) => (count ?? 0) > 0);

  function jumpIn() {
    setActiveWorkspaceId(workspace.id);
    router.push("/workspace");
  }

  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-white">{workspace.name}</h3>
          <span className={`badge mt-1.5 ${WORKSPACE_KIND_STYLES[workspace.kind]}`}>
            {WORKSPACE_KIND_LABELS[workspace.kind]}
          </span>
        </div>
        <button onClick={jumpIn} className="btn-secondary shrink-0 !px-3 !py-1.5 text-xs">
          Jump in &rarr;
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-lg border border-base-700 py-3">
          <p className="text-xl font-semibold text-white">{stats.campaigns}</p>
          <p className="text-xs text-slate-500">Campaigns</p>
        </div>
        <div className="rounded-lg border border-base-700 py-3">
          <p className="text-xl font-semibold text-white">{stats.sent}</p>
          <p className="text-xs text-slate-500">Sent</p>
        </div>
        <div className="rounded-lg border border-base-700 py-3">
          <p className="text-xl font-semibold text-white">{stats.interested}</p>
          <p className="text-xs text-slate-500">Interested</p>
        </div>
      </div>

      {stats.replies > 0 && (
        <p className="text-xs text-slate-500">{stats.replies} total replies</p>
      )}

      {metrics && metrics.weeks.length > 1 && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-base-700 px-3 py-2.5">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">Interested leads</p>
            <div className="mt-1 text-accent-400">
              <Sparkline values={metrics.weeks.map((p) => p.outreach_interested)} />
            </div>
          </div>
          {metrics.wow?.outreach_interested != null && (
            <WoWArrow delta={metrics.wow.outreach_interested} label="WoW" />
          )}
        </div>
      )}

      {contentEntries.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {contentEntries.map(([status, count]) => (
            <span key={status} className="badge bg-base-800 text-slate-400">
              {CONTENT_STATUS_LABELS[status] ?? status}: {count}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-600">No content yet.</p>
      )}
    </div>
  );
}
