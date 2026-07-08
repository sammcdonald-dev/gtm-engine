// Shared types mirroring backend/app/models.py + schemas.py per ARCHITECTURE.md

export type SocialPlatform = "youtube" | "tiktok" | "meta" | "x" | "linkedin";

export interface User {
  id: number;
  email: string;
  name: string;
  created_at: string;
  /** Set once the signed verify-email link is followed. Null/undefined = unverified. */
  verified_at?: string | null;
}

// ---------- Tenancy: Organization / Workspace / Membership ----------

export type Plan = "free" | "starter" | "agency";

export type MembershipRole = "owner" | "admin" | "member" | "client_viewer";

export interface Branding {
  app_name?: string;
  logo_url?: string;
  accent_color?: string;
  from_name?: string;
  from_email?: string;
  subdomain?: string;
  [key: string]: unknown;
}

export interface Organization {
  id: number;
  name: string;
  owner_id: number;
  plan: Plan;
  stripe_customer_id: string | null;
  branding: Branding;
  created_at: string;
  /** Set the first time a content item is approved — the activation metric (STAGE3_SPEC #4). */
  activated_at?: string | null;
}

export type WorkspaceKind = "product" | "client";

export interface WorkspaceSettings {
  llm_key?: string;
  smtp_host?: string;
  smtp_port?: number;
  smtp_username?: string;
  smtp_password?: string;
  sending_domain?: string;
  /** Set by POST /workspaces/{id}/verify-domain. */
  domain_verification?: DomainVerificationResult;
  [key: string]: unknown;
}

export interface Workspace {
  id: number;
  org_id: number;
  name: string;
  kind: WorkspaceKind;
  branding: Branding;
  settings: WorkspaceSettings;
  created_at: string;
}

export interface Membership {
  id: number;
  user_id: number;
  org_id: number;
  role: MembershipRole;
  // Populated by GET endpoints that join user info for a read-only members list.
  user?: User;
}

export interface PlanLimits {
  max_workspaces: number;
  generations_per_month: number;
}

export interface OrgUsage {
  workspaces: number;
  generations_this_month: number;
}

export interface OrgMeResponse {
  org: Organization;
  plan: Plan;
  usage: OrgUsage;
  limits: PlanLimits;
}

export interface WorkspaceStats {
  content_by_status: Partial<Record<ContentStatus, number>>;
  campaigns: number;
  sent: number;
  replies: number;
  interested: number;
}

export interface OrgDashboardEntry {
  workspace: Workspace;
  stats: WorkspaceStats;
}

export interface CheckoutResponse {
  url: string;
}

export interface AuthResponse {
  token: string;
  user: User;
  org: Organization;
  workspaces: Workspace[];
}

export type AssetKind = "image" | "video" | "audio";

export interface Asset {
  id: number;
  user_id: number;
  kind: AssetKind;
  filename: string;
  storage_key: string;
  storage_backend: "local" | "s3";
  url: string;
  created_at: string;
  expires_at: string | null;
}

export type ContentKind = "short_video" | "clip" | "image_post";

export type ContentStatus =
  | "draft"
  | "generating"
  | "ready_for_review"
  | "approved"
  | "scheduled"
  | "publishing"
  | "published"
  | "failed"
  | "rejected";

export interface ContentItem {
  id: number;
  user_id: number;
  title: string;
  prompt: string;
  kind: ContentKind;
  status: ContentStatus;
  script: string | null;
  asset_id: number | null;
  asset_url?: string | null;
  source_asset_ids: number[] | null;
  platform: SocialPlatform;
  social_account_id: number | null;
  scheduled_at: string | null;
  published_at: string | null;
  platform_url: string | null;
  error: string | null;
  created_at: string;
  /** True when the item is approved but no connected publisher exists for its platform — show the publish kit. */
  needs_publish_kit?: boolean;
  /** Rough per-generation cost (provider tokens x rate, or flat mock estimate). Nullable — trend matters, not precision. */
  gen_cost_estimate?: number | null;
}

export interface ScheduleConfig {
  id?: number;
  user_id?: number;
  platform: SocialPlatform;
  posts_per_week: number;
  allowed_days: number[];
  window_start: string;
  window_end: string;
  jitter_minutes: number;
  require_approval: boolean;
}

export type CampaignStatus = "draft" | "active" | "paused" | "done";

export interface Campaign {
  id: number;
  user_id: number;
  name: string;
  goal: string;
  email_subject_template: string;
  email_body_template: string;
  status: CampaignStatus;
  created_at: string;
}

export interface CampaignStats {
  sent: number;
  replies: number;
  interested: number;
}

export interface CampaignDetail extends Campaign {
  stats: CampaignStats;
}

export type ContactStatus =
  | "pending"
  | "sent"
  | "bounced"
  | "replied"
  | "interested"
  | "not_interested"
  | "unsubscribed";

export interface Contact {
  id: number;
  campaign_id: number;
  name: string;
  company: string | null;
  email: string;
  website: string | null;
  status: ContactStatus;
  notes: string | null;
}

export type MessageDirection = "outbound" | "inbound";
export type MessageStatus = "queued" | "sent" | "simulated" | "failed" | "received";
export type MessageClassification =
  | "interested"
  | "not_interested"
  | "auto_reply"
  | "other"
  | null;

export interface OutreachMessage {
  id: number;
  campaign_id: number;
  contact_id: number;
  direction: MessageDirection;
  subject: string | null;
  body: string;
  status: MessageStatus;
  classification: MessageClassification;
  sent_at: string | null;
}

export interface CampaignReport {
  stats: CampaignStats;
  messages: OutreachMessage[];
  classified_replies: OutreachMessage[];
}

export type BusinessModel = "b2b_saas" | "b2c" | "marketplace" | "service";

export interface GTMPlanInputs {
  business_name: string;
  business_model: BusinessModel;
  industry: string;
  target_market: string;
  stage: string;
  budget_band: string;
  extra_context?: string;
}

export interface Playbook {
  name: string;
  category: "proven" | "experimental";
  description: string;
  channels: string[];
  first_steps: string[];
  kpis: string[];
}

export interface GTMPlanData {
  positioning: string;
  icp: string;
  messaging_pillars: string[];
  proven_strategies: Playbook[];
  experimental_strategies: Playbook[];
  week_1_actions: string[];
  kpis: string[];
}

export interface GTMPlan {
  id: number;
  user_id: number;
  business_name: string;
  business_model: BusinessModel;
  industry: string;
  target_market: string;
  stage: string;
  budget_band: string;
  inputs: GTMPlanInputs;
  plan: GTMPlanData;
  created_at: string;
}

export interface ProviderStatus {
  [key: string]: {
    provider: string;
    configured: boolean;
  };
}

// ---------- Stage 2: white-label + client portal ----------

export interface ClientAccess {
  id: number;
  workspace_id: number;
  email: string;
  name: string;
  last_seen_at: string | null;
  created_at: string;
}

export interface ClientAccessInvite extends ClientAccess {
  /** Only present in the response to the invite call — the magic link to hand to the client. */
  invite_link?: string;
}

export type CommentAuthorKind = "agency" | "client";

export interface ContentComment {
  id: number;
  content_item_id: number;
  author_kind: CommentAuthorKind;
  author_name: string;
  body: string;
  created_at: string;
}

export interface PublishKit {
  video_url: string | null;
  caption: string;
  hashtags: string[];
  checklist: string[];
}

export type SocialAccountPlatform = SocialPlatform;

// Mirrors backend SocialAccountOut (app/schemas.py) exactly.
export interface SocialAccount {
  id: number;
  workspace_id: number;
  platform: SocialAccountPlatform;
  handle: string | null;
  status: string;
}

export interface YoutubeAuthUrlResponse {
  auth_url: string;
}

// ---------- Portal ----------

export interface PortalAuthResponse {
  token: string;
}

// Mirrors backend PortalClientOut (app/schemas.py) exactly — the portal JWT
// itself already carries client_access_id/workspace_id as claims, so /portal/me
// doesn't repeat them in the client sub-object.
export interface PortalClient {
  email: string;
  name: string | null;
}

// Mirrors backend PortalMeOut: `workspace` here is the trimmed
// {id, name, kind} the portal route hands back, not the full Workspace shape
// (no branding/settings duplication — branding is already merged at the top level).
export interface PortalMeResponse {
  workspace: Pick<Workspace, "id" | "name" | "kind">;
  branding: Branding;
  client: PortalClient;
}

// ---------- Reports ----------

export interface ReportContentSummary {
  shipped: number;
  approved: number;
  rejected: number;
  items: ContentItem[];
}

export interface ReportOutreachSummary {
  sent: number;
  replies: number;
  interested: number;
  classified_replies: OutreachMessage[];
}

export interface WorkspaceReport {
  workspace_id: number;
  month: string;
  content: ReportContentSummary;
  outreach: ReportOutreachSummary;
  published_urls: string[];
}

// ---------- Deliverability ----------

export interface SuppressionEntry {
  id: number;
  org_id: number;
  email: string;
  reason: "unsubscribed" | "bounced" | "manual";
  created_at: string;
}

export interface DomainVerificationResult {
  verified: boolean;
  spf_found: boolean;
  dmarc_found: boolean;
  checked_at: string;
}

export interface SendRunSummary {
  queued: number;
  skipped_suppressed: number;
  deferred_cap: number;
}

// ---------- Stage 3: portfolio intelligence + self-serve launch ----------

/** One data point in a weekly metrics series (pinned wire shape — GET /orgs/metrics). */
export interface MetricsWeekPoint {
  week_start: string;
  content_published: number;
  cost_per_published: number | null;
  outreach_sent: number;
  outreach_replies: number;
  outreach_interested: number;
  approval_rate: number | null;
}

/**
 * WoW deltas for a workspace. Per pinned spec this is `{}` (empty object) when
 * fewer than 2 weeks of data are available — every field is therefore
 * optional here even though the backend's "full" shape lists all five, and
 * consumers must use optional chaining rather than assuming presence.
 */
export interface WoWDeltas {
  content_published?: number | null;
  outreach_sent?: number | null;
  outreach_replies?: number | null;
  outreach_interested?: number | null;
  approval_rate?: number | null;
}

export interface WorkspaceMetrics {
  workspace_id: number;
  workspace_name: string;
  weeks: MetricsWeekPoint[];
  wow: WoWDeltas;
}

export interface OrgMetricsTotals {
  content_published: number;
  outreach_sent: number;
  outreach_replies: number;
  outreach_interested: number;
}

export interface OrgMetricsResponse {
  weeks: number;
  workspaces: WorkspaceMetrics[];
  org_totals: OrgMetricsTotals;
}

// ---------- Audience graph + cross-promo ----------

/** Mirrors backend AudienceContactOut exactly (pinned spec) — note there is no
 * `org_id` field on the wire (org scoping is implicit via auth) and
 * `source_workspace_id` is nullable. `source_workspace_name` is a
 * frontend-only derived field (looked up client-side from the workspaces
 * list), never sent by the API. */
export interface AudienceContact {
  id: number;
  email: string;
  name: string | null;
  company: string | null;
  source_workspace_id: number | null;
  source_workspace_name?: string;
  tags: string[];
  created_at: string;
}

export interface AudienceImportResult {
  count: number;
  deduped: number;
}

export interface CrossPromoPayload {
  source_workspace_id: number;
  target_workspace_id: number;
  angle?: string;
}

export interface CrossPromoResult {
  content_item: ContentItem;
  campaign: Campaign;
}

// ---------- GTM Audit (public lead magnet) ----------

export type MrrBand = "pre_revenue" | "0_5k" | "5_20k" | "20_100k" | "100k_plus";

/** Request body for POST /public/gtm-audit. Only `email` is required
 * server-side (GTMAuditIn has everything else optional/defaulted) but the
 * intake form always sends all fields for a complete plan. */
export interface GtmAuditInputs {
  email: string;
  product_url?: string;
  category?: string;
  current_channels: string[];
  mrr_band?: MrrBand;
}

/** Mirrors backend GTMAuditWeekActionOut exactly (pinned spec) — NOT a bare
 * string, NOT {text, cta}. */
export interface AuditPlanAction {
  action: string;
  playbook: string;
  cta?: string | null;
  cta_link?: string | null;
}

export interface AuditPlanWeek {
  week: number;
  theme: string;
  actions: AuditPlanAction[];
}

export interface AuditPlan {
  positioning: string;
  quick_wins: string[];
  channel_sequence: string[];
  weeks: AuditPlanWeek[];
  kpis: string[];
}

/** Mirrors backend GTMAuditOut exactly (pinned spec) — field is `share_token`,
 * not `token`. There is no JSON GET for a shared plan (see
 * `auditShareUrl`/`GET /public/gtm-audit/{token}`, which returns text/html) so
 * no corresponding "PublicAuditPlan" type exists here by design. */
export interface GtmAuditResponse {
  share_token: string;
  share_url: string;
  plan: AuditPlan;
}

// ---------- Onboarding templates ----------

export type WorkspaceTemplate = "saas_product" | "client_smb" | "newsletter";

export interface WorkspaceTemplateInfo {
  key: WorkspaceTemplate;
  name: string;
  description: string;
  kind: WorkspaceKind;
}

// ---------- Self-serve auth hardening ----------

export interface ForgotPasswordResponse {
  sent: boolean;
}

/** Mirrors backend ResetPasswordIn exactly (pinned spec) — field is
 * `password`, not `new_password`. */
export interface ResetPasswordPayload {
  token: string;
  password: string;
}

// Note: there is no VerifyEmailResponse type — GET /auth/verify-email returns
// a plain UserOut (200) or 400 on invalid/expired token. The frontend derives
// "verified" from `user.verified_at` being non-null; see lib/api.ts verifyEmail.
