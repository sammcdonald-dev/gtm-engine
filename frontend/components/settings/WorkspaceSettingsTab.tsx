"use client";

// "Workspace" settings tab: name/kind/sending-domain (PATCH /workspaces/{id})
// plus the existing publishing schedule config, both scoped to the active
// workspace.

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  getProviderStatus,
  getScheduleConfig,
  updateScheduleConfig,
  updateWorkspace,
  ApiError,
} from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import type { ProviderStatus, ScheduleConfig, SocialPlatform, WorkspaceKind } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import ClientAccessSection from "@/components/settings/ClientAccessSection";
import SocialAccountsSection from "@/components/settings/SocialAccountsSection";
import DomainVerification from "@/components/settings/DomainVerification";

const PLATFORMS: { value: SocialPlatform; label: string }[] = [
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
  { value: "meta", label: "Meta (FB/IG)" },
  { value: "x", label: "X" },
  { value: "linkedin", label: "LinkedIn" },
];

const DAYS = [
  { value: 0, label: "Mon" },
  { value: 1, label: "Tue" },
  { value: 2, label: "Wed" },
  { value: 3, label: "Thu" },
  { value: 4, label: "Fri" },
  { value: 5, label: "Sat" },
  { value: 6, label: "Sun" },
];

const DEFAULT_CONFIG: ScheduleConfig = {
  platform: "youtube",
  posts_per_week: 3,
  allowed_days: [0, 2, 4],
  window_start: "09:00",
  window_end: "17:00",
  jitter_minutes: 30,
  require_approval: true,
};

export default function WorkspaceSettingsTab() {
  const { activeWorkspace, refresh } = useWorkspace();

  // Workspace profile form
  const [wsName, setWsName] = useState("");
  const [wsKind, setWsKind] = useState<WorkspaceKind>("product");
  const [sendingDomain, setSendingDomain] = useState("");
  const [wsSaving, setWsSaving] = useState(false);
  const [wsError, setWsError] = useState<string | null>(null);
  const [wsNotice, setWsNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!activeWorkspace) return;
    setWsName(activeWorkspace.name);
    setWsKind(activeWorkspace.kind);
    setSendingDomain(activeWorkspace.settings?.sending_domain ?? "");
  }, [activeWorkspace]);

  async function handleWorkspaceSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeWorkspace) return;
    setWsSaving(true);
    setWsError(null);
    setWsNotice(null);
    try {
      await updateWorkspace(activeWorkspace.id, {
        name: wsName,
        kind: wsKind,
        settings: { ...activeWorkspace.settings, sending_domain: sendingDomain || undefined },
      });
      await refresh();
      setWsNotice("Workspace updated.");
    } catch (err) {
      setWsError(err instanceof ApiError ? err.message : "Failed to update workspace");
    } finally {
      setWsSaving(false);
    }
  }

  // Schedule config form
  const [config, setConfig] = useState<ScheduleConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await getScheduleConfig();
      setConfig(cfg);
    } catch {
      setConfig(DEFAULT_CONFIG);
    } finally {
      setLoading(false);
    }
    try {
      const status = await getProviderStatus();
      setProviders(status);
    } catch {
      setProviders(null);
    }
  }, []);

  useEffect(() => {
    if (activeWorkspace) load();
  }, [activeWorkspace, load]);

  function toggleDay(day: number) {
    setConfig((prev) => ({
      ...prev,
      allowed_days: prev.allowed_days.includes(day)
        ? prev.allowed_days.filter((d) => d !== day)
        : [...prev.allowed_days, day].sort(),
    }));
  }

  async function handleScheduleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateScheduleConfig(config);
      setConfig(updated);
      setNotice("Schedule settings saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  if (!activeWorkspace) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-6 w-6 text-accent-500" />
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <div className="card p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Workspace profile
          </h2>
          <ErrorBanner message={wsError} />
          {wsNotice && (
            <div className="mb-4 rounded-lg border border-signal-green/30 bg-signal-green/10 px-4 py-3 text-sm text-signal-green">
              {wsNotice}
            </div>
          )}
          <form onSubmit={handleWorkspaceSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="ws-name">
                Name
              </label>
              <input
                id="ws-name"
                required
                className="input"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Kind</label>
              <div className="flex gap-2">
                {(["product", "client"] as WorkspaceKind[]).map((k) => (
                  <button
                    type="button"
                    key={k}
                    onClick={() => setWsKind(k)}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm capitalize transition-colors ${
                      wsKind === k
                        ? "border-accent-500 bg-accent-500/10 text-accent-400"
                        : "border-base-600 text-slate-400 hover:border-base-500"
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="sending-domain">
                Sending domain
              </label>
              <input
                id="sending-domain"
                className="input"
                placeholder="mail.yourcompany.com"
                value={sendingDomain}
                onChange={(e) => setSendingDomain(e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-500">
                Used as the outbound email domain for this workspace&apos;s campaigns.
              </p>
              <DomainVerification sendingDomain={sendingDomain} />
            </div>
            <button type="submit" className="btn-primary w-full" disabled={wsSaving}>
              {wsSaving && <Spinner className="h-4 w-4" />}
              Save workspace
            </button>
          </form>
        </div>

        <ClientAccessSection />

        <SocialAccountsSection />

        <div className="card p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Provider status
          </h2>
          {providers ? (
            <div className="space-y-2">
              {Object.entries(providers).map(([key, val]) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-lg border border-base-700 px-4 py-3"
                >
                  <div>
                    <p className="text-sm capitalize text-slate-300">{key}</p>
                    <p className="text-xs text-slate-500">{val.provider}</p>
                  </div>
                  <span
                    className={`badge ${
                      val.configured
                        ? "bg-signal-green/15 text-signal-green"
                        : "bg-slate-500/15 text-slate-500"
                    }`}
                  >
                    {val.configured ? "Configured" : "Mock mode"}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Provider status unavailable — the app runs fully in mock mode
              until API keys are added.
            </p>
          )}
        </div>
      </div>

      <div className="card p-6">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Publishing schedule
        </h2>
        {loading ? (
          <div className="flex justify-center py-20">
            <Spinner className="h-6 w-6 text-accent-500" />
          </div>
        ) : (
          <>
            <ErrorBanner message={error} />
            {notice && (
              <div className="mb-4 rounded-lg border border-signal-green/30 bg-signal-green/10 px-4 py-3 text-sm text-signal-green">
                {notice}
              </div>
            )}
            <form onSubmit={handleScheduleSubmit} className="space-y-4">
              <div>
                <label className="label" htmlFor="platform">
                  Platform
                </label>
                <select
                  id="platform"
                  className="input"
                  value={config.platform}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, platform: e.target.value as SocialPlatform }))
                  }
                >
                  {PLATFORMS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label" htmlFor="posts_per_week">
                  Posts per week
                </label>
                <input
                  id="posts_per_week"
                  type="number"
                  min={1}
                  max={21}
                  className="input"
                  value={config.posts_per_week}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, posts_per_week: parseInt(e.target.value, 10) || 1 }))
                  }
                />
              </div>

              <div>
                <label className="label">Allowed days</label>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map((d) => (
                    <button
                      type="button"
                      key={d.value}
                      onClick={() => toggleDay(d.value)}
                      className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                        config.allowed_days.includes(d.value)
                          ? "border-accent-500 bg-accent-500/10 text-accent-400"
                          : "border-base-600 text-slate-400 hover:border-base-500"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="window_start">
                    Window start
                  </label>
                  <input
                    id="window_start"
                    type="time"
                    className="input"
                    value={config.window_start}
                    onChange={(e) => setConfig((p) => ({ ...p, window_start: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="window_end">
                    Window end
                  </label>
                  <input
                    id="window_end"
                    type="time"
                    className="input"
                    value={config.window_end}
                    onChange={(e) => setConfig((p) => ({ ...p, window_end: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label className="label" htmlFor="jitter">
                  Jitter (minutes)
                </label>
                <input
                  id="jitter"
                  type="number"
                  min={0}
                  max={240}
                  className="input"
                  value={config.jitter_minutes}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, jitter_minutes: parseInt(e.target.value, 10) || 0 }))
                  }
                />
                <p className="mt-1 text-xs text-slate-500">
                  Randomizes exact post time so your cadence doesn&apos;t look robotic.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-base-700 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-200">Require approval</p>
                  <p className="text-xs text-slate-500">Nothing publishes without your review.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, require_approval: !p.require_approval }))}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    config.require_approval ? "bg-accent-500" : "bg-base-600"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                      config.require_approval ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>

              <button type="submit" className="btn-primary w-full" disabled={saving}>
                {saving && <Spinner className="h-4 w-4" />}
                Save schedule
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
