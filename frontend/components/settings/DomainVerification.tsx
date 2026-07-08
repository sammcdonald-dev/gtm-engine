"use client";

// Domain verification badge + "Verify domain" button (STAGE2_SPEC.md #5):
// POST /workspaces/{id}/verify-domain checks SPF/DMARC for
// workspace.settings.sending_domain and stores the result back onto
// workspace.settings.domain_verification. We refresh the workspace context
// after a successful check so the badge (and the send-cap logic elsewhere)
// picks up the new state immediately.

import { useState } from "react";
import { verifyDomain, ApiError } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import Spinner from "@/components/Spinner";

export default function DomainVerification({ sendingDomain }: { sendingDomain: string }) {
  const { activeWorkspace, refresh } = useWorkspace();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const result = activeWorkspace?.settings?.domain_verification;

  async function handleVerify() {
    if (!activeWorkspace) return;
    setChecking(true);
    setError(null);
    try {
      await verifyDomain(activeWorkspace.id);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to verify domain");
    } finally {
      setChecking(false);
    }
  }

  if (!sendingDomain) {
    return (
      <p className="mt-1 text-xs text-slate-500">
        Set a sending domain above, then verify it to unlock full send volume.
      </p>
    );
  }

  return (
    <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-base-700 px-3 py-2.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {result ? (
            <span
              className={`badge ${
                result.verified
                  ? "bg-signal-green/15 text-signal-green"
                  : "bg-signal-amber/15 text-signal-amber"
              }`}
            >
              {result.verified ? "Verified" : "Unverified"}
            </span>
          ) : (
            <span className="badge bg-slate-500/15 text-slate-500">Not checked</span>
          )}
          {result && (
            <span className="text-xs text-slate-500">
              SPF {result.spf_found ? "✓" : "✗"} · DMARC {result.dmarc_found ? "✓" : "✗"}
            </span>
          )}
        </div>
        {result?.checked_at && (
          <p className="mt-1 text-xs text-slate-600">
            Last checked {new Date(result.checked_at).toLocaleString()}
          </p>
        )}
        {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
        {!result?.verified && (
          <p className="mt-1 text-xs text-slate-500">
            Unverified domains are capped at 10 sends/day.
          </p>
        )}
      </div>
      <button
        type="button"
        className="btn-secondary shrink-0 !px-3 !py-1.5 text-xs"
        disabled={checking}
        onClick={handleVerify}
      >
        {checking && <Spinner className="h-3.5 w-3.5" />}
        Verify domain
      </button>
    </div>
  );
}
