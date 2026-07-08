// Single API client module. All frontend HTTP calls go through here.
// Base URL from NEXT_PUBLIC_API_URL (default http://localhost:8000).
// JWT stored in localStorage under `gtm_token`, sent as `Authorization: Bearer`.
// Active workspace id stored in localStorage under `gtm_workspace_id`, sent as
// `X-Workspace-Id` on every request (see lib/workspace-context.tsx for the
// state that drives it). On 401, clears the token and redirects to /login.

import type {
  Asset,
  AudienceContact,
  AudienceImportResult,
  AuthResponse,
  Branding,
  Campaign,
  CampaignDetail,
  CampaignReport,
  CheckoutResponse,
  ClientAccessInvite,
  ContentComment,
  ContentItem,
  ContentKind,
  ContentStatus,
  CrossPromoPayload,
  CrossPromoResult,
  DomainVerificationResult,
  ForgotPasswordResponse,
  GTMPlan,
  GTMPlanInputs,
  GtmAuditInputs,
  GtmAuditResponse,
  Organization,
  OrgDashboardEntry,
  OrgMeResponse,
  OrgMetricsResponse,
  Plan,
  ProviderStatus,
  PublishKit,
  ResetPasswordPayload,
  ScheduleConfig,
  SendRunSummary,
  SocialAccount,
  SocialPlatform,
  User,
  Workspace,
  WorkspaceKind,
  WorkspaceReport,
  WorkspaceSettings,
  WorkspaceTemplate,
  YoutubeAuthUrlResponse,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const TOKEN_KEY = "gtm_token";
const WORKSPACE_KEY = "gtm_workspace_id";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
}

export function getActiveWorkspaceId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(WORKSPACE_KEY);
}

export function setActiveWorkspaceId(id: number | string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(WORKSPACE_KEY, String(id));
}

export function clearActiveWorkspaceId(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(WORKSPACE_KEY);
}

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

function redirectToLogin() {
  if (typeof window === "undefined") return;
  clearToken();
  if (window.location.pathname !== "/login") {
    window.location.href = "/login";
  }
}

export interface RequestOptions {
  method?: string;
  body?: unknown;
  isForm?: boolean;
  skipAuthRedirect?: boolean;
  skipWorkspaceHeader?: boolean;
  /** Extra headers merged in after auth/workspace headers (e.g. portal bearer token). */
  extraHeaders?: Record<string, string>;
  /** Called instead of the default 401 handling (e.g. portal token cleanup). Return true to suppress the default redirect-to-login behavior. */
  onUnauthorized?: () => boolean | void;
}

/**
 * Shared HTTP core used by both the authed app client below and
 * lib/portal-api.ts. Handles base URL, JSON (de)serialization, form bodies,
 * and uniform ApiError shaping. Callers own auth header injection via
 * `extraHeaders` and 401 handling via `onUnauthorized` so this stays
 * agnostic of which token store (app vs portal) is in play.
 */
export async function requestCore<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const {
    method = "GET",
    body,
    isForm = false,
    skipAuthRedirect = false,
    extraHeaders,
    onUnauthorized,
  } = opts;

  const headers: Record<string, string> = { ...extraHeaders };

  let fetchBody: BodyInit | undefined;
  if (body !== undefined) {
    if (isForm) {
      fetchBody = body as FormData;
    } else {
      headers["Content-Type"] = "application/json";
      fetchBody = JSON.stringify(body);
    }
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: fetchBody,
    });
  } catch (err) {
    throw new ApiError(0, "Network error — is the API reachable?", err);
  }

  if (res.status === 401) {
    const suppressed = onUnauthorized ? onUnauthorized() : false;
    if (!suppressed && !skipAuthRedirect) {
      redirectToLogin();
    }
    let detail = "Unauthorized";
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore
    }
    throw new ApiError(401, detail);
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    let data: unknown;
    try {
      data = await res.json();
      if (
        data &&
        typeof data === "object" &&
        "detail" in data &&
        typeof (data as { detail?: unknown }).detail === "string"
      ) {
        detail = (data as { detail: string }).detail;
      }
    } catch {
      // ignore, use default detail
    }
    throw new ApiError(res.status, detail, data);
  }

  if (res.status === 204) {
    return undefined as unknown as T;
  }

  const text = await res.text();
  if (!text) return undefined as unknown as T;
  return JSON.parse(text) as T;
}

interface AppRequestOptions {
  method?: string;
  body?: unknown;
  isForm?: boolean;
  skipAuthRedirect?: boolean;
  skipWorkspaceHeader?: boolean;
}

async function request<T>(path: string, opts: AppRequestOptions = {}): Promise<T> {
  const { skipWorkspaceHeader = false, ...rest } = opts;

  const extraHeaders: Record<string, string> = {};
  const token = getToken();
  if (token) extraHeaders["Authorization"] = `Bearer ${token}`;
  if (!skipWorkspaceHeader) {
    const workspaceId = getActiveWorkspaceId();
    if (workspaceId) extraHeaders["X-Workspace-Id"] = workspaceId;
  }

  return requestCore<T>(path, { ...rest, extraHeaders });
}

// ---------- Auth ----------

// Register stays a plain 3-field form — backend RegisterIn only accepts
// {email, password, name} (a `template` key would be silently ignored, see
// ambiguity resolution in app/onboarding/page.tsx). Template application
// happens post-registration via POST /workspaces {template} in the
// onboarding wizard, not at register time.
export async function register(
  email: string,
  password: string,
  name: string
): Promise<AuthResponse> {
  return request<AuthResponse>("/auth/register", {
    method: "POST",
    body: { email, password, name },
  });
}

export async function login(
  email: string,
  password: string
): Promise<AuthResponse> {
  return request<AuthResponse>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export async function getMe(): Promise<User> {
  return request<User>("/me");
}

// ---------- Self-serve auth hardening ----------

/** GET /auth/verify-email?token= — confirms the signed link from the register
 * email. Returns the full UserOut (200) with `verified_at` populated, or 400
 * if invalid/expired (surfaced as ApiError by requestCore). Uses requestCore
 * directly since this is reachable while logged out (the link may be opened
 * in a browser with no app session). There is no resend-verify-email
 * endpoint on the backend (see STAGE3 backend gaps) — do not add a "resend"
 * UI affordance. */
export async function verifyEmail(token: string): Promise<User> {
  return requestCore<User>(`/auth/verify-email?token=${encodeURIComponent(token)}`, {
    method: "GET",
  });
}

export async function forgotPassword(email: string): Promise<ForgotPasswordResponse> {
  return request<ForgotPasswordResponse>("/auth/forgot-password", {
    method: "POST",
    body: { email },
    skipAuthRedirect: true,
    skipWorkspaceHeader: true,
  });
}

/** POST /auth/reset-password {token, password} -> {reset: true} | 400. */
export async function resetPassword(payload: ResetPasswordPayload): Promise<{ reset: boolean }> {
  return requestCore<{ reset: boolean }>("/auth/reset-password", {
    method: "POST",
    body: payload,
  });
}

/** DELETE /orgs/me — owner only, requires the confirmation phrase server-side. */
export async function deleteOrg(confirmation: string): Promise<void> {
  return request<void>("/orgs/me", {
    method: "DELETE",
    body: { confirmation },
    skipWorkspaceHeader: true,
  });
}

// ---------- Organizations ----------

export async function getOrgMe(): Promise<OrgMeResponse> {
  return request<OrgMeResponse>("/orgs/me", { skipWorkspaceHeader: true });
}

export async function getOrgDashboard(): Promise<OrgDashboardEntry[]> {
  return request<OrgDashboardEntry[]>("/orgs/dashboard", { skipWorkspaceHeader: true });
}

/** GET /orgs/metrics?weeks=8 — per-workspace weekly series + org totals + WoW deltas (STAGE3_SPEC #1). */
export async function getOrgMetrics(weeks = 8): Promise<OrgMetricsResponse> {
  return request<OrgMetricsResponse>(`/orgs/metrics?weeks=${weeks}`, {
    skipWorkspaceHeader: true,
  });
}

export interface UpdateOrgPayload {
  name?: string;
  branding?: Branding;
}

/** PATCH /orgs/me — owner/admin only, gated behind the agency plan for branding per STAGE2_SPEC. */
export async function updateOrg(payload: UpdateOrgPayload): Promise<Organization> {
  return request<Organization>("/orgs/me", {
    method: "PATCH",
    body: payload,
    skipWorkspaceHeader: true,
  });
}

// ---------- Workspaces ----------

export async function listWorkspaces(): Promise<Workspace[]> {
  return request<Workspace[]>("/workspaces", { skipWorkspaceHeader: true });
}

export interface CreateWorkspacePayload {
  name: string;
  kind: WorkspaceKind;
  /** Seeds ScheduleConfig defaults + starter content prompts + a campaign skeleton (STAGE3_SPEC #4). */
  template?: WorkspaceTemplate;
}

export async function createWorkspace(
  payload: CreateWorkspacePayload
): Promise<Workspace> {
  return request<Workspace>("/workspaces", {
    method: "POST",
    body: payload,
    skipWorkspaceHeader: true,
  });
}

export interface UpdateWorkspacePayload {
  name?: string;
  kind?: WorkspaceKind;
  branding?: Branding;
  settings?: WorkspaceSettings;
}

export async function updateWorkspace(
  id: number | string,
  payload: UpdateWorkspacePayload
): Promise<Workspace> {
  return request<Workspace>(`/workspaces/${id}`, {
    method: "PATCH",
    body: payload,
    skipWorkspaceHeader: true,
  });
}

export async function deleteWorkspace(id: number | string): Promise<void> {
  return request<void>(`/workspaces/${id}`, {
    method: "DELETE",
    skipWorkspaceHeader: true,
  });
}

// ---------- Billing ----------

export async function createCheckout(plan: Plan): Promise<CheckoutResponse> {
  return request<CheckoutResponse>("/billing/checkout", {
    method: "POST",
    body: { plan },
    skipWorkspaceHeader: true,
  });
}

// ---------- Assets ----------

export async function listAssets(): Promise<Asset[]> {
  return request<Asset[]>("/assets");
}

export async function uploadAsset(file: File): Promise<Asset> {
  const form = new FormData();
  form.append("file", file);
  return request<Asset>("/assets", { method: "POST", body: form, isForm: true });
}

// ---------- Content ----------

export async function listContent(status?: ContentStatus): Promise<ContentItem[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return request<ContentItem[]>(`/content${qs}`);
}

export async function getContent(id: number | string): Promise<ContentItem> {
  return request<ContentItem>(`/content/${id}`);
}

export interface CreateContentPayload {
  title: string;
  prompt: string;
  kind: ContentKind;
  platform: SocialPlatform;
  source_asset_ids?: number[];
}

export async function createContent(
  payload: CreateContentPayload
): Promise<ContentItem> {
  return request<ContentItem>("/content", { method: "POST", body: payload });
}

export async function approveContent(
  id: number | string,
  scheduled_at?: string
): Promise<ContentItem> {
  return request<ContentItem>(`/content/${id}/approve`, {
    method: "POST",
    body: scheduled_at ? { scheduled_at } : {},
  });
}

export async function rejectContent(
  id: number | string,
  reason?: string
): Promise<ContentItem> {
  return request<ContentItem>(`/content/${id}/reject`, {
    method: "POST",
    body: reason ? { reason } : {},
  });
}

export async function regenerateContent(
  id: number | string,
  prompt?: string
): Promise<ContentItem> {
  return request<ContentItem>(`/content/${id}/regenerate`, {
    method: "POST",
    body: prompt ? { prompt } : {},
  });
}

export async function markPublished(
  id: number | string,
  platform_url: string
): Promise<ContentItem> {
  return request<ContentItem>(`/content/${id}/mark-published`, {
    method: "POST",
    body: { platform_url },
  });
}

// ---------- Schedule config ----------

export async function getScheduleConfig(): Promise<ScheduleConfig> {
  return request<ScheduleConfig>("/schedule-config");
}

export async function updateScheduleConfig(
  config: ScheduleConfig
): Promise<ScheduleConfig> {
  return request<ScheduleConfig>("/schedule-config", {
    method: "PUT",
    body: config,
  });
}

// ---------- Campaigns / outreach ----------

export interface CreateCampaignPayload {
  name: string;
  goal: string;
  email_subject_template: string;
  email_body_template: string;
}

export async function listCampaigns(): Promise<Campaign[]> {
  return request<Campaign[]>("/campaigns");
}

export async function createCampaign(
  payload: CreateCampaignPayload
): Promise<Campaign> {
  return request<Campaign>("/campaigns", { method: "POST", body: payload });
}

export async function getCampaign(id: number | string): Promise<CampaignDetail> {
  return request<CampaignDetail>(`/campaigns/${id}`);
}

export interface ContactInput {
  name: string;
  company?: string;
  email: string;
  website?: string;
}

export async function addContactsJson(
  campaignId: number | string,
  contacts: ContactInput[]
): Promise<{ count: number }> {
  return request<{ count: number }>(`/campaigns/${campaignId}/contacts`, {
    method: "POST",
    body: contacts,
  });
}

export async function addContactsCsv(
  campaignId: number | string,
  file: File
): Promise<{ count: number }> {
  const form = new FormData();
  form.append("file", file);
  return request<{ count: number }>(`/campaigns/${campaignId}/contacts`, {
    method: "POST",
    body: form,
    isForm: true,
  });
}

export async function sendCampaign(
  campaignId: number | string,
  limit?: number
): Promise<SendRunSummary> {
  return request<SendRunSummary>(`/campaigns/${campaignId}/send`, {
    method: "POST",
    body: limit ? { limit } : {},
  });
}

export async function getCampaignReport(
  campaignId: number | string
): Promise<CampaignReport> {
  return request<CampaignReport>(`/campaigns/${campaignId}/report`);
}

// ---------- GTM plans ----------

export async function createGtmPlan(payload: GTMPlanInputs): Promise<GTMPlan> {
  return request<GTMPlan>("/gtm/plans", { method: "POST", body: payload });
}

export async function listGtmPlans(): Promise<GTMPlan[]> {
  return request<GTMPlan[]>("/gtm/plans");
}

export async function getGtmPlan(id: number | string): Promise<GTMPlan> {
  return request<GTMPlan>(`/gtm/plans/${id}`);
}

// ---------- Health / providers ----------

export async function getProviderStatus(): Promise<ProviderStatus> {
  return request<ProviderStatus>("/health/providers", { skipAuthRedirect: true });
}

/**
 * Builds a fetchable URL for asset/report endpoints that the frontend embeds
 * directly in the DOM (<img src>, <video src>, <a href>) rather than calling
 * via fetch() — those can't carry an Authorization header, so the backend
 * (see app/deps.py get_current_user) accepts the same JWT as a `?token=`
 * query param fallback. `authToken` defaults to the app token; pass the
 * portal token explicitly for portal-rendered previews.
 */
export function assetUrl(path: string, authToken?: string | null): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const base = `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
  const token = authToken !== undefined ? authToken : getToken();
  if (!token) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}token=${encodeURIComponent(token)}`;
}

// ---------- Client access (agency side) ----------

export interface InviteClientPayload {
  email: string;
  name: string;
}

export async function listClientAccess(
  workspaceId: number | string
): Promise<ClientAccessInvite[]> {
  return request<ClientAccessInvite[]>(`/workspaces/${workspaceId}/client-access`, {
    skipWorkspaceHeader: true,
  });
}

/** Returns the invite with `invite_link` populated (mock-email mode) so the agency can copy the magic link. */
export async function inviteClient(
  workspaceId: number | string,
  payload: InviteClientPayload
): Promise<ClientAccessInvite> {
  return request<ClientAccessInvite>(`/workspaces/${workspaceId}/client-access`, {
    method: "POST",
    body: payload,
    skipWorkspaceHeader: true,
  });
}

export async function revokeClientAccess(
  workspaceId: number | string,
  clientAccessId: number | string
): Promise<void> {
  return request<void>(`/workspaces/${workspaceId}/client-access/${clientAccessId}`, {
    method: "DELETE",
    skipWorkspaceHeader: true,
  });
}

// ---------- Content comments (app side) ----------

export async function listContentComments(
  contentId: number | string
): Promise<ContentComment[]> {
  return request<ContentComment[]>(`/content/${contentId}/comments`);
}

export async function addContentComment(
  contentId: number | string,
  body: string
): Promise<ContentComment> {
  return request<ContentComment>(`/content/${contentId}/comments`, {
    method: "POST",
    body: { body },
  });
}

// ---------- Publish kit ----------

export async function getPublishKit(contentId: number | string): Promise<PublishKit> {
  return request<PublishKit>(`/content/${contentId}/publish-kit`);
}

// ---------- Social accounts / YouTube OAuth ----------

export async function listSocialAccounts(): Promise<SocialAccount[]> {
  return request<SocialAccount[]>("/social");
}

export async function getYoutubeAuthUrl(): Promise<YoutubeAuthUrlResponse> {
  return request<YoutubeAuthUrlResponse>("/social/youtube/auth-url");
}

export async function disconnectSocialAccount(id: number | string): Promise<void> {
  return request<void>(`/social/${id}`, { method: "DELETE" });
}

// ---------- Deliverability: domain verification ----------

export async function verifyDomain(
  workspaceId: number | string
): Promise<DomainVerificationResult> {
  return request<DomainVerificationResult>(`/workspaces/${workspaceId}/verify-domain`, {
    method: "POST",
    skipWorkspaceHeader: true,
  });
}

// ---------- Reports ----------

export async function getWorkspaceReport(
  workspaceId: number | string,
  month?: string
): Promise<WorkspaceReport> {
  const qs = month ? `?month=${encodeURIComponent(month)}` : "";
  return request<WorkspaceReport>(`/workspaces/${workspaceId}/report${qs}`, {
    skipWorkspaceHeader: true,
  });
}

/** Downloadable/printable report.html link — rendered as a plain <a href> in
 * the UI, so the auth token travels as a `?token=` query param (see
 * assetUrl's doc comment / app/deps.py get_current_user). */
export function reportHtmlUrl(workspaceId: number | string, month?: string): string {
  const params = new URLSearchParams();
  if (month) params.set("month", month);
  const token = getToken();
  if (token) params.set("token", token);
  const qs = params.toString();
  return `${API_BASE_URL}/workspaces/${workspaceId}/report.html${qs ? `?${qs}` : ""}`;
}

// ---------- Shared audience graph + cross-promo ----------

export interface ListAudiencePayload {
  tag?: string;
  source_workspace?: number | string;
}

export async function listAudience(
  filters: ListAudiencePayload = {}
): Promise<AudienceContact[]> {
  const params = new URLSearchParams();
  if (filters.tag) params.set("tag", filters.tag);
  if (filters.source_workspace) params.set("source_workspace", String(filters.source_workspace));
  const qs = params.toString();
  return request<AudienceContact[]>(`/audience${qs ? `?${qs}` : ""}`, {
    skipWorkspaceHeader: true,
  });
}

export async function importAudienceCsv(file: File): Promise<AudienceImportResult> {
  const form = new FormData();
  form.append("file", file);
  return request<AudienceImportResult>("/audience/import", {
    method: "POST",
    body: form,
    isForm: true,
    skipWorkspaceHeader: true,
  });
}

export async function createCrossPromo(
  payload: CrossPromoPayload
): Promise<CrossPromoResult> {
  return request<CrossPromoResult>("/crosspromo", {
    method: "POST",
    body: payload,
    skipWorkspaceHeader: true,
  });
}

/** CSV export links (contacts, audience, campaign results) — same `?token=`
 * pattern as reportHtmlUrl/assetUrl since these are plain <a href> browser
 * navigations, not fetch() calls (see app/deps.py get_current_user). */
export function audienceExportUrl(filters: ListAudiencePayload = {}): string {
  const params = new URLSearchParams();
  if (filters.tag) params.set("tag", filters.tag);
  if (filters.source_workspace) params.set("source_workspace", String(filters.source_workspace));
  const token = getToken();
  if (token) params.set("token", token);
  const qs = params.toString();
  return `${API_BASE_URL}/audience/export.csv${qs ? `?${qs}` : ""}`;
}

/** GET /campaigns/{id}/contacts/export.csv?workspace_id=<id> — requires an
 * explicit workspace_id query param (browser-nav downloads can't carry the
 * X-Workspace-Id header), plus the same ?token= auth fallback as other
 * direct-download links. */
export function contactsExportUrl(campaignId: number | string, workspaceId: number | string): string {
  const params = new URLSearchParams();
  params.set("workspace_id", String(workspaceId));
  const token = getToken();
  if (token) params.set("token", token);
  return `${API_BASE_URL}/campaigns/${campaignId}/contacts/export.csv?${params.toString()}`;
}

/** GET /campaigns/{id}/results/export.csv?workspace_id=<id> — note the path
 * segment is "results", not "report". */
export function campaignResultsExportUrl(campaignId: number | string, workspaceId: number | string): string {
  const params = new URLSearchParams();
  params.set("workspace_id", String(workspaceId));
  const token = getToken();
  if (token) params.set("token", token);
  return `${API_BASE_URL}/campaigns/${campaignId}/results/export.csv?${params.toString()}`;
}

// ---------- 90-Day GTM Audit (public lead magnet) ----------

/** POST /public/gtm-audit — no auth, heavily rate-limited (3/day/IP). Uses
 * requestCore directly (not the authed `request` wrapper) since this is a
 * logged-out surface with no token/workspace header to attach. */
export async function submitGtmAudit(payload: GtmAuditInputs): Promise<GtmAuditResponse> {
  return requestCore<GtmAuditResponse>("/public/gtm-audit", {
    method: "POST",
    body: payload,
  });
}

// Note: GET /public/gtm-audit/{token} returns text/html (a branded standalone
// page), not JSON — there is intentionally no fetch-and-render helper for it.
// `submitGtmAudit`'s response already includes an absolute `share_url`
// pointing at that HTML page; render it as a plain <a href> / share-link, do
// not fetch().json() it. `auditShareUrl` below is kept only for callers that
// have just a token (not the full response) and need to reconstruct the link.
export function auditShareUrl(token: string): string {
  return `${API_BASE_URL}/public/gtm-audit/${encodeURIComponent(token)}`;
}
