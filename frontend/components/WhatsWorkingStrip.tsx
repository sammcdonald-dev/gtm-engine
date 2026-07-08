// Org-level "what's working" strip (STAGE3_SPEC #1): best workspace by
// interested-leads trend, worst approval rate. Pure presentational — derives
// its two callouts from the same GET /orgs/metrics payload the dashboard
// cards use, so there's one source of truth for the numbers.

import Link from "next/link";
import { useWorkspace } from "@/lib/workspace-context";
import { formatWoWDelta } from "@/lib/format";
import type { WorkspaceMetrics } from "@/lib/types";

export default function WhatsWorkingStrip({ workspaces }: { workspaces: WorkspaceMetrics[] }) {
  const { setActiveWorkspaceId } = useWorkspace();

  const eligible = workspaces.filter((w) => w.weeks.length > 0);
  if (eligible.length === 0) return null;

  const best = [...eligible].sort(
    (a, b) => (b.wow?.outreach_interested ?? 0) - (a.wow?.outreach_interested ?? 0)
  )[0];

  const worst = [...eligible].sort((a, b) => {
    const aRate = a.weeks[a.weeks.length - 1]?.approval_rate ?? 0;
    const bRate = b.weeks[b.weeks.length - 1]?.approval_rate ?? 0;
    return aRate - bRate;
  })[0];

  const worstRate = worst.weeks[worst.weeks.length - 1]?.approval_rate ?? 0;

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      <StripCard
        tone="green"
        eyebrow="What's working"
        title={best.workspace_name}
        body={`Interested leads trending ${formatWoWDelta(best.wow?.outreach_interested ?? 0)} week over week — your best-performing workspace right now.`}
        onJump={() => setActiveWorkspaceId(best.workspace_id)}
      />
      <StripCard
        tone="amber"
        eyebrow="Needs attention"
        title={worst.workspace_name}
        body={`Lowest approval rate in the portfolio (${Math.round(worstRate)}%) — worth a look at what's landing in review.`}
        onJump={() => setActiveWorkspaceId(worst.workspace_id)}
      />
    </section>
  );
}

function StripCard({
  tone,
  eyebrow,
  title,
  body,
  onJump,
}: {
  tone: "green" | "amber";
  eyebrow: string;
  title: string;
  body: string;
  onJump: () => void;
}) {
  const toneClasses =
    tone === "green"
      ? "border-signal-green/30 bg-signal-green/5"
      : "border-signal-amber/30 bg-signal-amber/5";
  const eyebrowClasses = tone === "green" ? "text-signal-green" : "text-signal-amber";

  return (
    <div className={`card p-5 ${toneClasses}`}>
      <p className={`text-[10px] font-semibold uppercase tracking-wide ${eyebrowClasses}`}>{eyebrow}</p>
      <h3 className="mt-1.5 text-base font-semibold text-white">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-400">{body}</p>
      <Link href="/workspace" onClick={onJump} className="mt-3 inline-block text-xs font-medium text-accent-400 hover:text-accent-300">
        Jump in &rarr;
      </Link>
    </div>
  );
}
