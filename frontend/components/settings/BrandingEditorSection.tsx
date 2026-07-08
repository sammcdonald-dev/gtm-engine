"use client";

// Branding editor (STAGE2_SPEC.md #1): app name, logo URL, accent color
// (live preview), from name/email — PATCH /orgs/me {branding}. Gated behind
// the agency plan; other plans see the form disabled with an upsell banner
// (402 on submit is the backend's real gate, this is just the UX hint,
// matching the pattern used for workspace limits in NewWorkspaceModal).
//
// Live preview: rather than writing directly into BrandingProvider's applied
// CSS variables (which would theme the whole app mid-edit, including this
// settings page, before the save is confirmed), the preview card below
// renders its own scoped swatch. Once saved, refresh() re-hydrates
// WorkspaceProvider's `org`, which AppBrandingProvider picks up and applies
// app-wide.

import { FormEvent, useEffect, useState } from "react";
import { updateOrg, ApiError } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import { PLAN_LABELS, nextPlan } from "@/lib/format";
import type { Branding } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function BrandingEditorSection() {
  const { org, orgInfo, refresh } = useWorkspace();
  const [appName, setAppName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [accentColor, setAccentColor] = useState("#5b6cf9");
  const [fromName, setFromName] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);

  useEffect(() => {
    if (!org) return;
    const b: Branding = org.branding ?? {};
    setAppName(b.app_name ?? "");
    setLogoUrl(b.logo_url ?? "");
    setAccentColor(b.accent_color ?? "#5b6cf9");
    setFromName(b.from_name ?? "");
    setFromEmail(b.from_email ?? "");
  }, [org]);

  const isAgency = orgInfo?.plan === "agency";
  const upgrade = orgInfo ? nextPlan(orgInfo.plan) : null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    setLimitHit(false);
    try {
      const branding: Branding = {
        app_name: appName || undefined,
        logo_url: logoUrl || undefined,
        accent_color: accentColor || undefined,
        from_name: fromName || undefined,
        from_email: fromEmail || undefined,
      };
      await updateOrg({ branding });
      await refresh();
      setNotice("Branding updated.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setLimitHit(true);
        setError(err.message || "White-label branding isn't available on your current plan.");
      } else {
        setError(err instanceof ApiError ? err.message : "Failed to update branding");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card p-6">
      <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Branding
      </h2>
      <p className="mb-4 text-xs text-slate-500">
        Applied across your authed app and the client portal. Workspaces can
        override any of this individually in Workspace settings.
      </p>

      <ErrorBanner message={error} />

      {limitHit && (
        <div className="mb-4 rounded-lg border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm text-accent-300">
          White-label branding is part of the Agency plan.
          {upgrade && ` Upgrade to ${PLAN_LABELS[upgrade]} to customize it.`}
        </div>
      )}

      {notice && (
        <div className="mb-4 rounded-lg border border-signal-green/30 bg-signal-green/10 px-4 py-3 text-sm text-signal-green">
          {notice}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[1fr_auto]">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="app-name">
              App name
            </label>
            <input
              id="app-name"
              className="input"
              placeholder="Momentum"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="logo-url">
              Logo URL
            </label>
            <input
              id="logo-url"
              className="input"
              placeholder="https://yourcdn.com/logo.png"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="accent-color">
              Accent color
            </label>
            <div className="flex items-center gap-3">
              <input
                id="accent-color"
                type="color"
                className="h-10 w-14 shrink-0 cursor-pointer rounded-lg border border-base-600 bg-base-850"
                value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : "#5b6cf9"}
                onChange={(e) => setAccentColor(e.target.value)}
              />
              <input
                className="input"
                placeholder="#5b6cf9"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="from-name">
                From name
              </label>
              <input
                id="from-name"
                className="input"
                placeholder="Acme Agency"
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="from-email">
                From email
              </label>
              <input
                id="from-email"
                type="email"
                className="input"
                placeholder="hello@acmeagency.com"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving && <Spinner className="h-4 w-4" />}
            Save branding
          </button>
          {!isAgency && (
            <p className="text-xs text-slate-500">
              You can edit and save branding on any plan for previewing — the
              agency plan is required for it to apply outside your own account.
            </p>
          )}
        </form>

        <div className="w-full md:w-56">
          <p className="label">Live preview</p>
          <div className="overflow-hidden rounded-xl border border-base-700 bg-base-900">
            <div
              className="flex items-center gap-2 px-4 py-3"
              style={{ backgroundColor: accentColor || "#5b6cf9" }}
            >
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="" className="h-6 w-6 rounded object-contain" />
              ) : (
                <div className="flex h-6 w-6 items-center justify-center rounded bg-white/20 text-xs font-bold text-white">
                  {(appName || "M")[0]?.toUpperCase()}
                </div>
              )}
              <span className="truncate text-sm font-semibold text-white">
                {appName || "Momentum"}
              </span>
            </div>
            <div className="space-y-2 p-4">
              <div className="h-2 w-3/4 rounded bg-base-700" />
              <div className="h-2 w-1/2 rounded bg-base-700" />
              <button
                type="button"
                className="mt-2 w-full rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                style={{ backgroundColor: accentColor || "#5b6cf9" }}
              >
                Approve
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
