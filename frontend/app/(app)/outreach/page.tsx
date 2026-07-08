"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { listCampaigns, ApiError } from "@/lib/api";
import type { Campaign } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import { CampaignStatusBadge } from "@/components/StatusBadge";
import CreateCampaignModal from "@/components/CreateCampaignModal";

export default function OutreachPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await listCampaigns();
      setCampaigns(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load campaigns");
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
          <h1 className="text-2xl font-semibold text-white">Outreach</h1>
          <p className="mt-1 text-sm text-slate-400">
            Run personalized email campaigns and track replies automatically.
          </p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          + New campaign
        </button>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-6 w-6 text-accent-500" />
        </div>
      ) : campaigns.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-3 p-16 text-center">
          <p className="text-slate-300">No campaigns yet.</p>
          <p className="max-w-sm text-sm text-slate-500">
            Create a campaign, import your contact list, and let Momentum
            personalize and send outreach at scale.
          </p>
          <button className="btn-primary mt-2" onClick={() => setShowCreate(true)}>
            + New campaign
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {campaigns.map((c) => (
            <Link
              key={c.id}
              href={`/outreach/${c.id}`}
              className="card flex items-center justify-between gap-4 p-4 transition-colors hover:border-base-500"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <h3 className="truncate font-medium text-slate-100">{c.name}</h3>
                  <CampaignStatusBadge status={c.status} />
                </div>
                <p className="mt-1 truncate text-sm text-slate-500">{c.goal}</p>
              </div>
              <span className="shrink-0 text-xs text-slate-600">
                {new Date(c.created_at).toLocaleDateString()}
              </span>
            </Link>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateCampaignModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            load();
          }}
        />
      )}
    </div>
  );
}
