import datetime as dt

from pydantic import BaseModel, ConfigDict, model_validator

NEEDS_PUBLISH_KIT_MARKER = "NEEDS_PUBLISH_KIT: "


class RegisterIn(BaseModel):
    email: str
    password: str
    name: str | None = None


class LoginIn(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    name: str | None = None
    verified_at: dt.datetime | None = None
    created_at: dt.datetime


class OrganizationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    owner_id: int
    plan: str
    stripe_customer_id: str | None = None
    branding: dict = {}
    activated_at: dt.datetime | None = None
    created_at: dt.datetime


class OrgUpdateIn(BaseModel):
    name: str | None = None
    branding: dict | None = None


class WorkspaceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    org_id: int
    name: str
    kind: str
    branding: dict
    settings: dict
    created_at: dt.datetime


class WorkspaceCreateIn(BaseModel):
    name: str
    kind: str = "product"
    template: str | None = None


class WorkspaceUpdateIn(BaseModel):
    name: str | None = None
    kind: str | None = None
    branding: dict | None = None
    settings: dict | None = None


class TokenOut(BaseModel):
    token: str
    user: UserOut
    org: OrganizationOut
    workspaces: list[WorkspaceOut]


class UsageOut(BaseModel):
    workspaces: int
    generations_this_month: int


class LimitsOut(BaseModel):
    max_workspaces: int
    generations_per_month: int


class OrgMeOut(BaseModel):
    org: OrganizationOut
    plan: str
    usage: UsageOut
    limits: LimitsOut


class WorkspaceStatsOut(BaseModel):
    content_by_status: dict[str, int]
    campaigns: int
    sent: int
    replies: int
    interested: int


class WorkspaceDashboardOut(BaseModel):
    workspace: WorkspaceOut
    stats: WorkspaceStatsOut


class CheckoutIn(BaseModel):
    plan: str


class AssetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    kind: str
    filename: str
    storage_backend: str
    url: str | None = None
    created_at: dt.datetime
    expires_at: dt.datetime | None = None


class ContentCreateIn(BaseModel):
    title: str
    prompt: str | None = None
    kind: str
    platform: str | None = None
    source_asset_ids: list[int] = []


class ContentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    prompt: str | None = None
    kind: str
    status: str
    script: str | None = None
    asset_id: int | None = None
    source_asset_ids: list[int] = []
    platform: str | None = None
    social_account_id: int | None = None
    scheduled_at: dt.datetime | None = None
    published_at: dt.datetime | None = None
    platform_url: str | None = None
    error: str | None = None
    gen_cost_estimate: float | None = None
    created_at: dt.datetime
    asset_url: str | None = None
    # Derived, not a DB column: the scheduler carries "no connected publisher"
    # state by prefixing `error` with NEEDS_PUBLISH_KIT_MARKER (see
    # app/scheduler.py) rather than adding a new column. We surface that as a
    # real boolean here and strip the marker back out of `error` so the
    # client never sees the internal marker string and `error` stays clean
    # for genuine failures.
    needs_publish_kit: bool = False

    @model_validator(mode="after")
    def _split_publish_kit_marker(self) -> "ContentOut":
        if self.error and self.error.startswith(NEEDS_PUBLISH_KIT_MARKER):
            self.needs_publish_kit = True
            self.error = None
        return self


class ApproveIn(BaseModel):
    scheduled_at: dt.datetime | None = None


class RejectIn(BaseModel):
    reason: str | None = None


class RegenerateIn(BaseModel):
    prompt: str | None = None


class MarkPublishedIn(BaseModel):
    platform_url: str


class ScheduleConfigOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    platform: str
    posts_per_week: int
    allowed_days: list[int]
    window_start: str
    window_end: str
    jitter_minutes: int
    require_approval: bool


class ScheduleConfigIn(BaseModel):
    platform: str | None = None
    posts_per_week: int | None = None
    allowed_days: list[int] | None = None
    window_start: str | None = None
    window_end: str | None = None
    jitter_minutes: int | None = None
    require_approval: bool | None = None


class CampaignCreateIn(BaseModel):
    name: str
    goal: str | None = None
    email_subject_template: str | None = None
    email_body_template: str | None = None


class CampaignOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    goal: str | None = None
    email_subject_template: str | None = None
    email_body_template: str | None = None
    status: str
    created_at: dt.datetime


class ContactIn(BaseModel):
    name: str | None = None
    company: str | None = None
    email: str
    website: str | None = None
    notes: str | None = None


class ContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str | None = None
    company: str | None = None
    email: str
    website: str | None = None
    status: str
    notes: str | None = None


class SendCampaignIn(BaseModel):
    limit: int | None = None


class GTMPlanCreateIn(BaseModel):
    business_name: str
    business_model: str
    industry: str | None = None
    target_market: str | None = None
    stage: str | None = None
    budget_band: str | None = None
    extra_context: str | None = None


class GTMPlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    business_name: str
    business_model: str
    industry: str | None = None
    target_market: str | None = None
    stage: str | None = None
    budget_band: str | None = None
    inputs: dict
    plan: dict
    created_at: dt.datetime


class ClientAccessInviteIn(BaseModel):
    email: str
    name: str | None = None


class ClientAccessOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    workspace_id: int
    email: str
    name: str | None = None
    expires_at: dt.datetime
    last_seen_at: dt.datetime | None = None
    created_at: dt.datetime


class ClientAccessInviteOut(BaseModel):
    client_access: ClientAccessOut
    invite_link: str


class PortalAuthOut(BaseModel):
    token: str


class PortalClientOut(BaseModel):
    email: str
    name: str | None = None


class PortalMeOut(BaseModel):
    workspace: dict
    branding: dict
    client: PortalClientOut


class CommentIn(BaseModel):
    body: str


class CommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    content_item_id: int
    author_kind: str
    author_name: str | None = None
    body: str
    created_at: dt.datetime


class ApproveRejectWithCommentIn(BaseModel):
    scheduled_at: dt.datetime | None = None
    comment: str | None = None


class RejectWithCommentIn(BaseModel):
    reason: str | None = None
    comment: str | None = None


class PublishKitOut(BaseModel):
    video_url: str | None = None
    caption: str
    hashtags: list[str]
    checklist: list[str]


class SocialAccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    workspace_id: int
    platform: str
    handle: str | None = None
    status: str


class DomainVerificationOut(BaseModel):
    spf_found: bool
    dmarc_found: bool
    verified: bool
    checked_at: dt.datetime


# ==================== Stage 3 ====================

class WorkspaceMetricsWeekOut(BaseModel):
    week_start: str
    content_published: int
    cost_per_published: float | None = None
    outreach_sent: int
    outreach_replies: int
    outreach_interested: int
    approval_rate: float | None = None


class WorkspaceMetricsSeriesOut(BaseModel):
    workspace_id: int
    workspace_name: str
    weeks: list[WorkspaceMetricsWeekOut]
    wow: dict


class OrgMetricsOut(BaseModel):
    weeks: int
    workspaces: list[WorkspaceMetricsSeriesOut]
    org_totals: dict


class AudienceContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    name: str | None = None
    company: str | None = None
    source_workspace_id: int | None = None
    tags: list[str] = []
    created_at: dt.datetime


class AudienceImportOut(BaseModel):
    count: int
    deduped: int


class CrossPromoIn(BaseModel):
    source_workspace_id: int
    target_workspace_id: int
    angle: str | None = None


class CrossPromoOut(BaseModel):
    content_item: ContentOut
    campaign: CampaignOut


class GTMAuditIn(BaseModel):
    email: str
    product_url: str | None = None
    category: str | None = None
    current_channels: list[str] = []
    mrr_band: str | None = None


class GTMAuditWeekActionOut(BaseModel):
    action: str
    playbook: str
    cta: str | None = None
    cta_link: str | None = None


class GTMAuditWeekOut(BaseModel):
    week: int
    theme: str
    actions: list[GTMAuditWeekActionOut]


class GTMAuditPlanOut(BaseModel):
    positioning: str
    quick_wins: list[str]
    channel_sequence: list[str]
    weeks: list[GTMAuditWeekOut]
    kpis: list[str]


class GTMAuditOut(BaseModel):
    share_token: str
    share_url: str
    plan: GTMAuditPlanOut


class LeadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    product_url: str | None = None
    inputs: dict
    plan: dict
    converted_org_id: int | None = None
    created_at: dt.datetime


class ForgotPasswordIn(BaseModel):
    email: str


class ResetPasswordIn(BaseModel):
    token: str
    password: str


class OrgDeleteIn(BaseModel):
    confirmation: str

