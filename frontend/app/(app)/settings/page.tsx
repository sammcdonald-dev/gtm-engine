"use client";

// Settings: Workspace tab (profile + publishing schedule) and Organization
// tab (plan, usage, upgrade, members). Tab state is mirrored to the URL
// (?tab=workspace|organization) so links like the dashboard's "Upgrade your
// plan" can deep-link straight into the right tab.
//
// If MockBilling handled a checkout it redirects back to
// /settings?upgraded=<plan> (see STAGE1_SPEC.md "Billing") — we re-fetch org
// info on that param so the new plan shows immediately.

import { useEffect, useState } from "react";
import { useWorkspace } from "@/lib/workspace-context";
import WorkspaceSettingsTab from "@/components/settings/WorkspaceSettingsTab";
import OrganizationSettingsTab from "@/components/settings/OrganizationSettingsTab";

type Tab = "workspace" | "organization";

export default function SettingsPage() {
  const { refresh } = useWorkspace();
  const [tab, setTab] = useState<Tab>("workspace");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("tab");
    if (requested === "organization" || requested === "workspace") {
      setTab(requested);
    }
    if (params.get("upgraded")) {
      refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectTab(next: Tab) {
    setTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState({}, "", url.toString());
    }
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage this workspace and your organization&apos;s plan.
        </p>
      </div>

      <div className="mb-6 flex gap-1 border-b border-base-700">
        {(
          [
            { id: "workspace", label: "Workspace" },
            { id: "organization", label: "Organization" },
          ] as { id: Tab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => selectTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t.id
                ? "border-accent-500 text-white"
                : "border-transparent text-slate-500 hover:text-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "workspace" ? <WorkspaceSettingsTab /> : <OrganizationSettingsTab />}
    </div>
  );
}
