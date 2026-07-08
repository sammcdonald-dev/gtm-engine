"use client";

import { FormEvent, useState } from "react";
import { createWorkspace, ApiError } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import { PLAN_LABELS, nextPlan } from "@/lib/format";
import type { Workspace, WorkspaceKind } from "@/lib/types";
import ErrorBanner from "./ErrorBanner";
import Spinner from "./Spinner";

export default function NewWorkspaceModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (workspace: Workspace) => void;
}) {
  const { orgInfo, refresh } = useWorkspace();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<WorkspaceKind>("product");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLimitHit(false);
    setLoading(true);
    try {
      const ws = await createWorkspace({ name, kind });
      await refresh();
      onCreated(ws);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setLimitHit(true);
        setError(err.message || "Workspace limit reached for your plan.");
      } else {
        setError(err instanceof ApiError ? err.message : "Failed to create workspace");
      }
    } finally {
      setLoading(false);
    }
  }

  const upgrade = orgInfo ? nextPlan(orgInfo.plan) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="w-full max-w-md card p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">New workspace</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <ErrorBanner message={error} />

        {limitHit && upgrade && (
          <div className="mb-4 rounded-lg border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm text-accent-300">
            You&apos;ve hit the workspace limit for the {PLAN_LABELS[orgInfo!.plan]} plan.
            Upgrade to {PLAN_LABELS[upgrade]} in Settings → Organization for more workspaces.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="ws-name">
              Workspace name
            </label>
            <input
              id="ws-name"
              required
              className="input"
              placeholder="Acme Client Co."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Kind</label>
            <div className="flex gap-2">
              {(["product", "client"] as WorkspaceKind[]).map((k) => (
                <button
                  type="button"
                  key={k}
                  onClick={() => setKind(k)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm capitalize transition-colors ${
                    kind === k
                      ? "border-accent-500 bg-accent-500/10 text-accent-400"
                      : "border-base-600 text-slate-400 hover:border-base-500"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading && <Spinner className="h-4 w-4" />}
              Create workspace
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
