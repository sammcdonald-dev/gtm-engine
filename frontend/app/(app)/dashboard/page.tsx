"use client";

// Org-level dashboard: one card per workspace (from GET /orgs/dashboard) plus
// a plan usage-vs-limits summary (from GET /orgs/me). The per-workspace
// content/outreach/GTM view lives at /workspace.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getOrgDashboard, getOrgMe, getOrgMetrics, ApiError } from "@/lib/api";
import { PLAN_LABELS } from "@/lib/format";
import type { OrgDashboardEntry, OrgMeResponse, OrgMetricsResponse } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import UsageBar from "@/components/UsageBar";
import WorkspaceDashboardCard from "@/components/WorkspaceDashboardCard";
import WhatsWorkingStrip from "@/components/WhatsWorkingStrip";

export default function OrgDashboardPage() {
  const [entries, setEntries] = useState<OrgDashboardEntry[]>([]);
  const [orgInfo, setOrgInfo] = useState<OrgMeResponse | null>(null);
  const [metrics, setMetrics] = useState<OrgMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashboard, info] = await Promise.all([getOrgDashboard(), getOrgMe()]);
      setEntries(dashboard);
      setOrgInfo(info);
      // Metrics is a heavier, independent query — don't block first paint on
      // it, and don't fail the whole dashboard if it errors (e.g. brand new
      // org with no series data yet).
      getOrgMetrics(8)
        .then(setMetrics)
        .catch(() => setMetrics(null));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">
            {orgInfo ? orgInfo.org.name : "Dashboard"}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Every workspace in your org, at a glance.
          </p>
        </div>
        {orgInfo && (
          <span className="badge bg-accent-500/15 text-accent-400">
            {PLAN_LABELS[orgInfo.plan]} plan
          </span>
        )}
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-6 w-6 text-accent-500" />
        </div>
      ) : (
        <div className="space-y-8">
          {orgInfo && (
            <section className="card space-y-4 p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Plan usage
              </h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <UsageBar
                  label="Workspaces"
                  used={orgInfo.usage.workspaces}
                  limit={orgInfo.limits.max_workspaces}
                />
                <UsageBar
                  label="Generations this month"
                  used={orgInfo.usage.generations_this_month}
                  limit={orgInfo.limits.generations_per_month}
                />
              </div>
              <p className="text-xs text-slate-500">
                Need more room?{" "}
                <Link href="/settings?tab=organization" className="text-accent-400 hover:text-accent-300">
                  Upgrade your plan &rarr;
                </Link>
              </p>
            </section>
          )}

          {metrics !== null && <WhatsWorkingStrip workspaces={metrics.workspaces} />}

          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Workspaces
            </h2>
            {entries.length === 0 ? (
              <div className="card flex flex-col items-center justify-center gap-2 p-16 text-center">
                <p className="text-slate-300">No workspaces yet.</p>
                <p className="max-w-sm text-sm text-slate-500">
                  Use the switcher in the sidebar to create your first workspace.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {entries.map((entry) => (
                  <WorkspaceDashboardCard
                    key={entry.workspace.id}
                    entry={entry}
                    metrics={metrics?.workspaces.find((m) => m.workspace_id === entry.workspace.id)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
