"use client";

// "Client access" section (STAGE2_SPEC.md #2): invite a client to the
// portal for the active workspace, list existing invites, revoke, and copy
// the magic link straight from the invite response (mock-email mode returns
// `invite_link` on POST /workspaces/{id}/client-access — no separate
// "resend" endpoint in the contract, so re-inviting the same email is how an
// agency gets a fresh link).
//
// Gated behind the agency plan per spec ("starter gets portal for 1
// workspace as a taste") — we don't hide the section on lower plans since
// the backend enforces the real gate; instead we surface the 402 upsell
// banner inline, matching the pattern in NewWorkspaceModal.

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  inviteClient,
  listClientAccess,
  revokeClientAccess,
  ApiError,
} from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import { PLAN_LABELS, nextPlan } from "@/lib/format";
import type { ClientAccessInvite } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function ClientAccessSection() {
  const { activeWorkspace, orgInfo } = useWorkspace();
  const [clients, setClients] = useState<ClientAccessInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [revokingId, setRevokingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    try {
      const data = await listClientAccess(activeWorkspace.id);
      setClients(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load client access");
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    if (!activeWorkspace) return;
    setInviting(true);
    setError(null);
    setLimitHit(false);
    setLastInviteLink(null);
    try {
      const invite = await inviteClient(activeWorkspace.id, { email, name });
      setLastInviteLink(invite.invite_link ?? null);
      setName("");
      setEmail("");
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setLimitHit(true);
        setError(err.message || "Client portal isn't available on your current plan.");
      } else {
        setError(err instanceof ApiError ? err.message : "Failed to invite client");
      }
    } finally {
      setInviting(false);
    }
  }

  async function handleRevoke(id: number) {
    if (!activeWorkspace) return;
    setRevokingId(id);
    try {
      await revokeClientAccess(activeWorkspace.id, id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to revoke access");
    } finally {
      setRevokingId(null);
    }
  }

  async function copyLink(link: string, id: number) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(id);
      setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1500);
    } catch {
      // clipboard API unavailable — the link is still visible/selectable in the UI
    }
  }

  const upgrade = orgInfo ? nextPlan(orgInfo.plan) : null;

  return (
    <div className="card p-6">
      <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Client access
      </h2>
      <p className="mb-4 text-xs text-slate-500">
        Invite your client to review and approve content for this workspace
        through their own branded portal — no login to your app required.
      </p>

      <ErrorBanner message={error} />

      {limitHit && (
        <div className="mb-4 rounded-lg border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm text-accent-300">
          The client portal is part of the Agency plan.
          {upgrade && ` Upgrade to ${PLAN_LABELS[upgrade]} in Settings → Organization to invite clients.`}
        </div>
      )}

      {lastInviteLink && (
        <div className="mb-4 rounded-lg border border-signal-green/30 bg-signal-green/10 px-4 py-3 text-sm text-signal-green">
          <p className="mb-1.5 font-medium">Invite created — share this magic link with your client:</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-base-900/60 px-2 py-1 text-xs text-slate-200">
              {lastInviteLink}
            </code>
            <button
              type="button"
              className="btn-secondary shrink-0 !px-2.5 !py-1 text-xs"
              onClick={() => copyLink(lastInviteLink, -1)}
            >
              {copiedId === -1 ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleInvite} className="mb-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <input
          required
          className="input"
          placeholder="Client name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          required
          type="email"
          className="input"
          placeholder="client@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={inviting}>
          {inviting && <Spinner className="h-4 w-4" />}
          Invite
        </button>
      </form>

      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner className="h-5 w-5 text-accent-500" />
        </div>
      ) : clients.length === 0 ? (
        <p className="text-sm text-slate-500">No clients invited yet.</p>
      ) : (
        <div className="space-y-2">
          {clients.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-base-700 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-200">{c.name}</p>
                <p className="truncate text-xs text-slate-500">{c.email}</p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {c.last_seen_at ? `Last seen ${new Date(c.last_seen_at).toLocaleDateString()}` : "Not seen yet"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {c.invite_link && (
                  <button
                    type="button"
                    className="btn-secondary !px-2.5 !py-1 text-xs"
                    onClick={() => copyLink(c.invite_link!, c.id)}
                  >
                    {copiedId === c.id ? "Copied" : "Copy link"}
                  </button>
                )}
                <button
                  type="button"
                  className="btn-danger !px-2.5 !py-1 text-xs"
                  disabled={revokingId === c.id}
                  onClick={() => handleRevoke(c.id)}
                >
                  {revokingId === c.id ? <Spinner className="h-3.5 w-3.5" /> : "Revoke"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
