import datetime as dt

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .db import Base


def now():
    return dt.datetime.utcnow()


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    name = Column(String, nullable=True)
    verified_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=now)


class Organization(Base):
    __tablename__ = "organizations"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    plan = Column(String, default="free", nullable=False)  # free|starter|agency
    stripe_customer_id = Column(String, nullable=True)
    branding = Column(JSON, default=dict)
    activated_at = Column(DateTime, nullable=True)  # first content approval
    created_at = Column(DateTime, default=now)

    workspaces = relationship("Workspace", back_populates="org", cascade="all, delete-orphan")
    memberships = relationship("Membership", back_populates="org", cascade="all, delete-orphan")


class Workspace(Base):
    __tablename__ = "workspaces"
    id = Column(Integer, primary_key=True)
    org_id = Column(Integer, ForeignKey("organizations.id"), nullable=False, index=True)
    name = Column(String, nullable=False)
    kind = Column(String, default="product", nullable=False)  # product|client
    branding = Column(JSON, default=dict)
    settings = Column(JSON, default=dict)  # llm_key?, smtp overrides?, sending_domain?
    created_at = Column(DateTime, default=now)

    org = relationship("Organization", back_populates="workspaces")


class Membership(Base):
    __tablename__ = "memberships"
    __table_args__ = ({"sqlite_autoincrement": True},)
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    org_id = Column(Integer, ForeignKey("organizations.id"), nullable=False)
    role = Column(String, default="owner", nullable=False)  # owner|admin|member|client_viewer

    org = relationship("Organization", back_populates="memberships")


class SocialAccount(Base):
    __tablename__ = "social_accounts"
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    platform = Column(String, nullable=False)  # youtube|tiktok|meta|x|linkedin
    handle = Column(String, nullable=True)
    oauth_token = Column(String, nullable=True)
    refresh_token = Column(String, nullable=True)
    token_expires_at = Column(DateTime, nullable=True)
    status = Column(String, default="disconnected")


class Asset(Base):
    __tablename__ = "assets"
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    kind = Column(String, nullable=False)  # image|video|audio
    filename = Column(String, nullable=False)
    storage_key = Column(String, nullable=False)
    storage_backend = Column(String, default="local")  # local|s3
    url = Column(String, nullable=True)
    created_at = Column(DateTime, default=now)
    expires_at = Column(DateTime, nullable=True)


class ContentItem(Base):
    __tablename__ = "content_items"
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    prompt = Column(Text, nullable=True)
    kind = Column(String, nullable=False)  # short_video|clip|image_post
    status = Column(String, default="draft")
    script = Column(Text, nullable=True)
    asset_id = Column(Integer, ForeignKey("assets.id"), nullable=True)
    source_asset_ids = Column(JSON, default=list)
    platform = Column(String, nullable=True)
    social_account_id = Column(Integer, ForeignKey("social_accounts.id"), nullable=True)
    scheduled_at = Column(DateTime, nullable=True)
    published_at = Column(DateTime, nullable=True)
    platform_url = Column(String, nullable=True)
    error = Column(Text, nullable=True)
    gen_cost_estimate = Column(Float, nullable=True)
    created_at = Column(DateTime, default=now)


class ScheduleConfig(Base):
    __tablename__ = "schedule_configs"
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, unique=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    platform = Column(String, default="manual")
    posts_per_week = Column(Integer, default=3)
    allowed_days = Column(JSON, default=lambda: [0, 1, 2, 3, 4])
    window_start = Column(String, default="09:00")
    window_end = Column(String, default="17:00")
    jitter_minutes = Column(Integer, default=30)
    require_approval = Column(Boolean, default=True)


class Campaign(Base):
    __tablename__ = "campaigns"
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    goal = Column(String, nullable=True)
    email_subject_template = Column(String, nullable=True)
    email_body_template = Column(Text, nullable=True)
    status = Column(String, default="draft")
    created_at = Column(DateTime, default=now)


class Contact(Base):
    __tablename__ = "contacts"
    id = Column(Integer, primary_key=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), nullable=False)
    name = Column(String, nullable=True)
    company = Column(String, nullable=True)
    email = Column(String, nullable=False)
    website = Column(String, nullable=True)
    status = Column(String, default="pending")
    notes = Column(Text, nullable=True)


class OutreachMessage(Base):
    __tablename__ = "outreach_messages"
    id = Column(Integer, primary_key=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), nullable=False)
    contact_id = Column(Integer, ForeignKey("contacts.id"), nullable=False)
    direction = Column(String, nullable=False)  # outbound|inbound
    subject = Column(String, nullable=True)
    body = Column(Text, nullable=True)
    status = Column(String, default="queued")
    classification = Column(String, nullable=True)
    sent_at = Column(DateTime, nullable=True)


class ClientAccess(Base):
    __tablename__ = "client_access"
    __table_args__ = ({"sqlite_autoincrement": True},)
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    email = Column(String, nullable=False)
    name = Column(String, nullable=True)
    token_hash = Column(String, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    last_seen_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=now)


class ContentComment(Base):
    __tablename__ = "content_comments"
    id = Column(Integer, primary_key=True)
    content_item_id = Column(Integer, ForeignKey("content_items.id"), nullable=False, index=True)
    author_kind = Column(String, nullable=False)  # agency|client
    author_name = Column(String, nullable=True)
    body = Column(Text, nullable=False)
    created_at = Column(DateTime, default=now)


class SuppressionEntry(Base):
    __tablename__ = "suppression_entries"
    id = Column(Integer, primary_key=True)
    org_id = Column(Integer, ForeignKey("organizations.id"), nullable=False, index=True)
    email = Column(String, nullable=False)
    reason = Column(String, nullable=False)  # unsubscribed|bounced|manual
    created_at = Column(DateTime, default=now)


class GTMPlan(Base):
    __tablename__ = "gtm_plans"
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    business_name = Column(String, nullable=False)
    business_model = Column(String, nullable=False)
    industry = Column(String, nullable=True)
    target_market = Column(String, nullable=True)
    stage = Column(String, nullable=True)
    budget_band = Column(String, nullable=True)
    inputs = Column(JSON, default=dict)
    plan = Column(JSON, default=dict)
    created_at = Column(DateTime, default=now)


class AudienceContact(Base):
    __tablename__ = "audience_contacts"
    __table_args__ = (
        UniqueConstraint("org_id", "email", name="uq_audience_contacts_org_email"),
        {"sqlite_autoincrement": True},
    )
    id = Column(Integer, primary_key=True)
    org_id = Column(Integer, ForeignKey("organizations.id"), nullable=False, index=True)
    email = Column(String, nullable=False)
    name = Column(String, nullable=True)
    company = Column(String, nullable=True)
    source_workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=True)
    tags = Column(JSON, default=list)
    created_at = Column(DateTime, default=now)


class Lead(Base):
    __tablename__ = "leads"
    id = Column(Integer, primary_key=True)
    email = Column(String, nullable=False, index=True)
    product_url = Column(String, nullable=True)
    inputs = Column(JSON, default=dict)
    plan = Column(JSON, default=dict)
    converted_org_id = Column(Integer, ForeignKey("organizations.id"), nullable=True)
    created_at = Column(DateTime, default=now)
