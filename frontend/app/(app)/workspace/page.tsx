"use client";

// Per-workspace dashboard (the original single-tenant dashboard). Scoped
// automatically by the active workspace's X-Workspace-Id header — see
// lib/api.ts / lib/workspace-context.tsx.

import { useEffect, useState } from "react";
import Link from "next/link";
import { listContent, listCampaigns, listGtmPlans, getCampaign } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import { WORKSPACE_KIND_LABELS, WORKSPACE_KIND_STYLES } from "@/lib/format";
import type { Campaign, ContentItem, ContentStatus, GTMPlan } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import { ContentStatusBadge } from "@/components/StatusBadge";

const STATUS_ORDER: ContentStatus[] = [
  "ready_for_review",
  "generating",
  "approved",
  "scheduled",
  "published",
  "draft",
  "failed",
  "rejected",
];

export default function WorkspaceDashboardPage() {
  const { activeWorkspace } = useWorkspace();
  const [content, setContent] = useState<ContentItem[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignStats, setCampaignStats] = useState<{ sent: number; replies: number; interested: number }>({
    sent: 0,
    replies: 0,
    interested: 0,
  });
  const [latestPlan, setLatestPlan] = useState<GTMPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeWorkspace) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [contentItems, campaignList, plans] = await Promise.all([
          listContent(),
          listCampaigns(),
          listGtmPlans(),
        ]);
        if (cancelled) return;
        setContent(contentItems);
        setCampaigns(campaignList);
        setLatestPlan(plans[0] ?? null);

        const details = await Promise.all(
          campaignList.map((c) => getCampaign(c.id).catch(() => null))
        );
        if (cancelled) return;
        const totals = details.reduce(
          (acc, d) => {
            if (!d) return acc;
            acc.sent += d.stats.sent;
            acc.replies += d.stats.replies;
            acc.interested += d.stats.interested;
            return acc;
          },
          { sent: 0, replies: 0, interested: 0 }
        );
        setCampaignStats(totals);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load dashboard");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [activeWorkspace]);

  const counts = STATUS_ORDER.reduce<Record<string, number>>((acc, s) => {
    acc[s] = content.filter((c) => c.status === s).length;
    return acc;
  }, {});

  const activeCampaigns = campaigns.filter((c) => c.status === "active").length;

  return (
    <div>
      <div className="mb-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-white">
              {activeWorkspace?.name ?? "Workspace"}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              A snapshot of your content pipeline, outreach, and strategy.
            </p>
          </div>
          {activeWorkspace && (
            <span className={`badge ${WORKSPACE_KIND_STYLES[activeWorkspace.kind]}`}>
              {WORKSPACE_KIND_LABELS[activeWorkspace.kind]}
            </span>
          )}
        </div>
        <Link href="/workspace/report" className="btn-secondary shrink-0">
          Monthly report
        </Link>
      </div>

      <ErrorBanner message={error} />

      {loading || !activeWorkspace ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-6 w-6 text-accent-500" />
        </div>
      ) : (
        <div className="space-y-8">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Content pipeline
              </h2>
              <Link href="/content" className="text-sm text-accent-400 hover:text-accent-300">
                View queue &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {STATUS_ORDER.slice(0, 4).map((status) => (
                <div key={status} className="card p-5">
                  <p className="text-3xl font-semibold text-white">{counts[status] ?? 0}</p>
                  <div className="mt-2">
                    <ContentStatusBadge status={status} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Outreach
              </h2>
              <Link href="/outreach" className="text-sm text-accent-400 hover:text-accent-300">
                View campaigns &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="card p-5">
                <p className="text-3xl font-semibold text-white">{campaigns.length}</p>
                <p className="mt-2 text-sm text-slate-400">Campaigns</p>
              </div>
              <div className="card p-5">
                <p className="text-3xl font-semibold text-white">{activeCampaigns}</p>
                <p className="mt-2 text-sm text-slate-400">Active</p>
              </div>
              <div className="card p-5">
                <p className="text-3xl font-semibold text-white">{campaignStats.sent}</p>
                <p className="mt-2 text-sm text-slate-400">Emails sent</p>
              </div>
              <div className="card p-5">
                <p className="text-3xl font-semibold text-white">{campaignStats.interested}</p>
                <p className="mt-2 text-sm text-slate-400">Interested replies</p>
              </div>
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Latest GTM plan
              </h2>
              <Link href="/gtm" className="text-sm text-accent-400 hover:text-accent-300">
                Go to strategy &rarr;
              </Link>
            </div>
            {latestPlan ? (
              <div className="card p-6">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-white">{latestPlan.business_name}</h3>
                  <span className="text-xs text-slate-500">
                    {new Date(latestPlan.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-400">
                  {latestPlan.plan?.positioning}
                </p>
              </div>
            ) : (
              <div className="card p-6 text-sm text-slate-400">
                No GTM plan yet.{" "}
                <Link href="/gtm" className="text-accent-400 hover:text-accent-300">
                  Generate your first plan &rarr;
                </Link>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
