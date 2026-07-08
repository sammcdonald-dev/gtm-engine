"use client";

// "Organization" settings tab: plan + usage (GET /orgs/me), upgrade buttons
// (POST /billing/checkout -> redirect to returned url), and a read-only
// members list.
//
// Contract note: the spec asks for a "members list read-only" here but the
// API surface in STAGE1_SPEC.md doesn't define a members-list endpoint, and
// the tenancy model is MVP-scoped to "users belong to exactly one org" (i.e.
// the signed-in user, as owner). We render that one row from `user` + `org`
// rather than inventing an endpoint the backend doesn't expose — this list
// naturally grows once the backend adds member invites/listing.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createCheckout, deleteOrg, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useWorkspace } from "@/lib/workspace-context";
import { PLAN_LABELS, PLAN_ORDER, nextPlan } from "@/lib/format";
import type { Plan } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import UsageBar from "@/components/UsageBar";
import BrandingEditorSection from "@/components/settings/BrandingEditorSection";

const DELETE_PHRASE = "delete my organization";

const PLAN_DESCRIPTIONS: Record<Plan, string> = {
  free: "1 workspace, 10 generations/mo — good for trying things out.",
  starter: "3 workspaces, 100 generations/mo — for a small team running one product.",
  agency: "25 workspaces, 1000 generations/mo — built for agencies managing clients.",
};

export default function OrganizationSettingsTab() {
  const { user, logout } = useAuth();
  const { org, orgInfo, refresh } = useWorkspace();
  const router = useRouter();
  const [checkingOut, setCheckingOut] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canDelete = deleteConfirmation.trim().toLowerCase() === DELETE_PHRASE;

  async function handleDeleteOrg() {
    if (!canDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteOrg(deleteConfirmation.trim());
      // Org (and every workspace/membership under it) is gone — the user row
      // itself survives, but there's nothing left to show them here, so log
      // out and send them to a fresh start.
      logout();
      router.push("/register");
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : "Failed to delete organization");
    } finally {
      setDeleting(false);
    }
  }

  async function handleUpgrade(plan: Plan) {
    setError(null);
    setCheckingOut(plan);
    try {
      const { url } = await createCheckout(plan);
      if (typeof window !== "undefined") {
        window.location.href = url;
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to start checkout");
      setCheckingOut(null);
    }
  }

  if (!org || !orgInfo) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-6 w-6 text-accent-500" />
      </div>
    );
  }

  const upgrade = nextPlan(orgInfo.plan);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <div className="card p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Current plan
          </h2>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-lg font-semibold text-white">{PLAN_LABELS[orgInfo.plan]}</p>
              <p className="text-sm text-slate-500">{org.name}</p>
            </div>
            <span className="badge bg-accent-500/15 text-accent-400">{PLAN_LABELS[orgInfo.plan]}</span>
          </div>

          <div className="space-y-5">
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
        </div>

        <div className="card p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Members
          </h2>
          <div className="space-y-2">
            {user && (
              <div className="flex items-center justify-between rounded-lg border border-base-700 px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-base-700 text-sm font-semibold text-slate-200">
                    {user.name?.[0]?.toUpperCase() ?? "?"}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-200">{user.name}</p>
                    <p className="text-xs text-slate-500">{user.email}</p>
                  </div>
                </div>
                <span className="badge bg-accent-500/15 text-accent-400 capitalize">
                  {user.id === org.owner_id ? "owner" : "member"}
                </span>
              </div>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Invite teammates is on the roadmap — for now each org has a single owner.
          </p>
        </div>

        <BrandingEditorSection />

        <div className="card border-red-500/30 p-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-red-400">
            Danger zone
          </h2>
          <p className="mb-4 text-sm text-slate-400">
            Permanently delete this organization — every workspace, content item, asset,
            campaign, contact, and GTM plan. This cannot be undone. Owner role required.
          </p>

          <ErrorBanner message={deleteError} />

          <label className="label" htmlFor="delete-confirmation">
            Type <span className="font-mono text-slate-300">{DELETE_PHRASE}</span> to confirm
          </label>
          <input
            id="delete-confirmation"
            className="input mb-3"
            placeholder={DELETE_PHRASE}
            value={deleteConfirmation}
            onChange={(e) => setDeleteConfirmation(e.target.value)}
          />
          <button
            className="btn-danger w-full"
            disabled={!canDelete || deleting}
            onClick={handleDeleteOrg}
          >
            {deleting && <Spinner className="h-4 w-4" />}
            Delete organization
          </button>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Upgrade
        </h2>

        <ErrorBanner message={error} />

        <div className="space-y-3">
          {PLAN_ORDER.map((plan) => {
            const isCurrent = plan === orgInfo.plan;
            const isDowngradeOrSame =
              PLAN_ORDER.indexOf(plan) <= PLAN_ORDER.indexOf(orgInfo.plan);
            return (
              <div
                key={plan}
                className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                  isCurrent ? "border-accent-500 bg-accent-500/5" : "border-base-700"
                }`}
              >
                <div className="min-w-0 pr-4">
                  <p className="text-sm font-medium text-slate-200">{PLAN_LABELS[plan]}</p>
                  <p className="text-xs text-slate-500">{PLAN_DESCRIPTIONS[plan]}</p>
                </div>
                {isCurrent ? (
                  <span className="badge shrink-0 bg-slate-500/15 text-slate-400">Current</span>
                ) : isDowngradeOrSame ? (
                  <span className="shrink-0 text-xs text-slate-600">—</span>
                ) : (
                  <button
                    className="btn-secondary shrink-0 !px-3 !py-1.5 text-xs"
                    disabled={checkingOut !== null}
                    onClick={() => handleUpgrade(plan)}
                  >
                    {checkingOut === plan && <Spinner className="h-3.5 w-3.5" />}
                    Upgrade
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {upgrade && (
          <p className="mt-4 text-xs text-slate-500">
            Upgrading to {PLAN_LABELS[upgrade]} raises your workspace and generation limits immediately.
          </p>
        )}

        <button
          className="mt-4 w-full text-center text-xs text-slate-500 hover:text-slate-300"
          onClick={() => refresh()}
        >
          Refresh usage
        </button>
      </div>
    </div>
  );
}
