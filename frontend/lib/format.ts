// Small formatting/display helpers shared across pages & components.
// Keeping these here avoids re-deriving labels/colors in every page that
// touches plans, workspace kinds, or usage numbers.

import type { MrrBand, Plan, PlanLimits, WorkspaceKind, WorkspaceTemplate } from "./types";

export const PLAN_LABELS: Record<Plan, string> = {
  free: "Free",
  starter: "Starter",
  agency: "Agency",
};

export const PLAN_ORDER: Plan[] = ["free", "starter", "agency"];

export function nextPlan(plan: Plan): Plan | null {
  const idx = PLAN_ORDER.indexOf(plan);
  if (idx === -1 || idx === PLAN_ORDER.length - 1) return null;
  return PLAN_ORDER[idx + 1];
}

export const WORKSPACE_KIND_LABELS: Record<WorkspaceKind, string> = {
  product: "Product",
  client: "Client",
};

export const WORKSPACE_KIND_STYLES: Record<WorkspaceKind, string> = {
  product: "bg-accent-500/15 text-accent-400",
  client: "bg-signal-amber/15 text-signal-amber",
};

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

/** Percentage (0-100, clamped) of usage against a limit. Treats <=0 limit as unlimited (0%). */
export function usagePercent(used: number, limit: number): number {
  if (!limit || limit <= 0) return 0;
  return Math.min(100, Math.round((used / limit) * 100));
}

export function usageBarColor(percent: number): string {
  if (percent >= 100) return "bg-signal-red";
  if (percent >= 75) return "bg-signal-amber";
  return "bg-accent-500";
}

export function isAtLimit(used: number, limit: number): boolean {
  return limit > 0 && used >= limit;
}

export function planLimitSummary(limits: PlanLimits): string {
  return `${limits.max_workspaces} workspace${limits.max_workspaces === 1 ? "" : "s"} · ${limits.generations_per_month} generations/mo`;
}

// ---------- Stage 3: portfolio intelligence ----------

/** Formats a WoW delta as a signed percentage string, e.g. "+12%" / "-4%" / "0%". */
export function formatWoWDelta(delta: number): string {
  const rounded = Math.round(delta * 100) / 100;
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${rounded}%`;
}

export function wowDeltaColor(delta: number): string {
  if (delta > 0) return "text-signal-green";
  if (delta < 0) return "text-signal-red";
  return "text-slate-500";
}

export const WORKSPACE_TEMPLATE_LABELS: Record<WorkspaceTemplate, string> = {
  saas_product: "SaaS Product",
  client_smb: "Client / SMB",
  newsletter: "Newsletter",
};

export const WORKSPACE_TEMPLATE_DESCRIPTIONS: Record<WorkspaceTemplate, string> = {
  saas_product:
    "For a B2B SaaS product — short-form content cadence, outbound campaign skeleton aimed at ICP accounts.",
  client_smb:
    "For agencies managing a local/SMB client — lighter posting cadence, review-heavy workflow, client-friendly content prompts.",
  newsletter:
    "For a written newsletter or creator brand — long-form-to-clips pipeline, subscriber growth outreach skeleton.",
};

export const MRR_BAND_LABELS: Record<MrrBand, string> = {
  pre_revenue: "Pre-revenue",
  "0_5k": "$0 – $5k MRR",
  "5_20k": "$5k – $20k MRR",
  "20_100k": "$20k – $100k MRR",
  "100k_plus": "$100k+ MRR",
};

export const CURRENT_CHANNEL_OPTIONS = [
  "SEO / content",
  "Paid social",
  "Paid search",
  "Cold outbound",
  "Organic social",
  "Community",
  "Partnerships",
  "Product-led / virality",
  "Email newsletter",
  "None yet",
];
