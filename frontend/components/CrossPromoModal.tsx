"use client";

// Cross-promo modal (STAGE3_SPEC #2): source + target workspace pickers (must
// differ) + optional angle textarea. On success shows links to the newly
// created draft content item and draft campaign so the user can jump
// straight into the review queue / outreach detail page.

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createCrossPromo, ApiError } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import type { CrossPromoResult } from "@/lib/types";
import ErrorBanner from "./ErrorBanner";
import Spinner from "./Spinner";

export default function CrossPromoModal({ onClose }: { onClose: () => void }) {
  const { workspaces } = useWorkspace();
  const [sourceId, setSourceId] = useState<string>(workspaces[0]?.id ? String(workspaces[0].id) : "");
  const [targetId, setTargetId] = useState<string>(
    workspaces[1]?.id ? String(workspaces[1].id) : ""
  );
  const [angle, setAngle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CrossPromoResult | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!sourceId || !targetId) {
      setError("Pick both a source and target workspace.");
      return;
    }
    if (sourceId === targetId) {
      setError("Source and target workspaces must be different.");
      return;
    }
    setLoading(true);
    try {
      const res = await createCrossPromo({
        source_workspace_id: Number(sourceId),
        target_workspace_id: Number(targetId),
        angle: angle.trim() || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create cross-promo");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="w-full max-w-lg card p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Cross-promote to another workspace</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {result ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-signal-green/30 bg-signal-green/10 px-4 py-3 text-sm text-signal-green">
              Draft content and a draft campaign were created. Nothing has been sent — review
              both before approving/sending.
            </div>
            <div className="space-y-2">
              <Link
                href={`/content/${result.content_item.id}`}
                className="block rounded-lg border border-base-700 px-4 py-3 text-sm text-slate-200 hover:border-base-500"
              >
                View draft content: <span className="text-accent-400">{result.content_item.title}</span>
              </Link>
              <Link
                href={`/outreach/${result.campaign.id}`}
                className="block rounded-lg border border-base-700 px-4 py-3 text-sm text-slate-200 hover:border-base-500"
              >
                View draft campaign: <span className="text-accent-400">{result.campaign.name}</span>
              </Link>
            </div>
            <div className="flex justify-end">
              <button className="btn-secondary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <ErrorBanner message={error} />

            <div>
              <label className="label" htmlFor="source-ws">
                Source workspace (audience to promote to)
              </label>
              <select
                id="source-ws"
                className="input"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
              >
                <option value="">Select a workspace</option>
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="target-ws">
                Target workspace (what you're promoting)
              </label>
              <select
                id="target-ws"
                className="input"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                <option value="">Select a workspace</option>
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="angle">
                Angle (optional)
              </label>
              <textarea
                id="angle"
                rows={3}
                className="input resize-none"
                placeholder="e.g. Bundle discount for existing customers"
                value={angle}
                onChange={(e) => setAngle(e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-500">
                Defaults to a generic cross-promote message if left blank.
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={onClose} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={loading} className="btn-primary">
                {loading && <Spinner className="h-4 w-4" />}
                Create draft
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
