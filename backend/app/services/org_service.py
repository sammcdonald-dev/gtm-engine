import datetime as dt

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import Asset, Campaign, Contact, ContentItem, Organization, OutreachMessage, Workspace
from ..plans import PLANS
from ..schemas import (
    LimitsOut,
    OrganizationOut,
    OrgMeOut,
    OrgUpdateIn,
    UsageOut,
    WorkspaceDashboardOut,
    WorkspaceOut,
    WorkspaceStatsOut,
)

DELETE_CONFIRMATION_PHRASE = "delete my organization"


def count_generations_this_month(db: Session, org: Organization) -> int:
    month_start = dt.datetime.utcnow().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    workspace_ids = [w.id for w in db.query(Workspace.id).filter(Workspace.org_id == org.id)]
    if not workspace_ids:
        return 0
    return (
        db.query(ContentItem)
        .filter(ContentItem.workspace_id.in_(workspace_ids), ContentItem.created_at >= month_start)
        .count()
    )


def get_org_summary(db: Session, org: Organization) -> OrgMeOut:
    limits = PLANS[org.plan]
    workspace_count = db.query(Workspace).filter(Workspace.org_id == org.id).count()
    generations = count_generations_this_month(db, org)
    return OrgMeOut(
        org=OrganizationOut.model_validate(org),
        plan=org.plan,
        usage=UsageOut(workspaces=workspace_count, generations_this_month=generations),
        limits=LimitsOut(max_workspaces=limits["max_workspaces"], generations_per_month=limits["generations_per_month"]),
    )


def _workspace_stats(db: Session, workspace_id: int) -> WorkspaceStatsOut:
    content_items = db.query(ContentItem).filter(ContentItem.workspace_id == workspace_id).all()
    content_by_status: dict[str, int] = {}
    for item in content_items:
        content_by_status[item.status] = content_by_status.get(item.status, 0) + 1

    campaigns = db.query(Campaign).filter(Campaign.workspace_id == workspace_id).all()
    campaign_ids = [c.id for c in campaigns]

    sent = replies = interested = 0
    if campaign_ids:
        messages = db.query(OutreachMessage).filter(OutreachMessage.campaign_id.in_(campaign_ids)).all()
        sent = sum(1 for m in messages if m.direction == "outbound" and m.status in ("sent", "simulated"))
        replies = sum(1 for m in messages if m.direction == "inbound")
        interested = (
            db.query(Contact)
            .filter(Contact.campaign_id.in_(campaign_ids), Contact.status == "interested")
            .count()
        )

    return WorkspaceStatsOut(
        content_by_status=content_by_status,
        campaigns=len(campaigns),
        sent=sent,
        replies=replies,
        interested=interested,
    )


def get_org_dashboard(db: Session, org: Organization) -> list[WorkspaceDashboardOut]:
    workspaces = db.query(Workspace).filter(Workspace.org_id == org.id).order_by(Workspace.created_at).all()
    return [
        WorkspaceDashboardOut(workspace=WorkspaceOut.model_validate(w), stats=_workspace_stats(db, w.id))
        for w in workspaces
    ]


def update_org(db: Session, org: Organization, payload: OrgUpdateIn) -> OrganizationOut:
    fields = payload.model_dump(exclude_unset=True)
    if "branding" in fields and not PLANS[org.plan]["white_label"]:
        raise HTTPException(
            status_code=402, detail=f"Plan '{org.plan}' does not include white-label branding. Upgrade to continue."
        )
    if "name" in fields and fields["name"] is not None:
        org.name = fields["name"]
    if "branding" in fields and fields["branding"] is not None:
        org.branding = fields["branding"]
    db.commit()
    db.refresh(org)
    return OrganizationOut.model_validate(org)


def delete_org(db: Session, org: Organization, confirmation: str) -> None:
    """Owner-only, requires typing the exact confirmation phrase. FKs have no
    DB-level ON DELETE CASCADE (sqlite-portable, matches the rest of the
    schema), so workspace-scoped tables are purged explicitly before the org
    row goes; Organization.workspaces relationship cascade handles the
    workspaces themselves. Storage objects are best-effort cleaned — a failed
    delete on one asset shouldn't block the org delete."""
    if confirmation.strip().lower() != DELETE_CONFIRMATION_PHRASE:
        raise HTTPException(status_code=400, detail=f"Confirmation phrase must be exactly: '{DELETE_CONFIRMATION_PHRASE}'")

    from ..models import (
        AudienceContact,
        ClientAccess,
        ContentComment,
        GTMPlan,
        ScheduleConfig,
        SocialAccount,
        SuppressionEntry,
    )
    from ..storage import storage

    workspace_ids = [w.id for w in db.query(Workspace.id).filter(Workspace.org_id == org.id)]

    if workspace_ids:
        assets = db.query(Asset).filter(Asset.workspace_id.in_(workspace_ids)).all()
        for asset in assets:
            try:
                storage.delete(asset.storage_key)
            except Exception:
                pass

        content_ids = [c.id for c in db.query(ContentItem.id).filter(ContentItem.workspace_id.in_(workspace_ids))]
        if content_ids:
            db.query(ContentComment).filter(ContentComment.content_item_id.in_(content_ids)).delete(synchronize_session=False)
        db.query(ContentItem).filter(ContentItem.workspace_id.in_(workspace_ids)).delete(synchronize_session=False)
        db.query(Asset).filter(Asset.workspace_id.in_(workspace_ids)).delete(synchronize_session=False)

        campaign_ids = [c.id for c in db.query(Campaign.id).filter(Campaign.workspace_id.in_(workspace_ids))]
        if campaign_ids:
            contact_ids = [c.id for c in db.query(Contact.id).filter(Contact.campaign_id.in_(campaign_ids))]
            db.query(OutreachMessage).filter(OutreachMessage.campaign_id.in_(campaign_ids)).delete(synchronize_session=False)
            db.query(Contact).filter(Contact.campaign_id.in_(campaign_ids)).delete(synchronize_session=False)
        db.query(Campaign).filter(Campaign.workspace_id.in_(workspace_ids)).delete(synchronize_session=False)

        db.query(GTMPlan).filter(GTMPlan.workspace_id.in_(workspace_ids)).delete(synchronize_session=False)
        db.query(ScheduleConfig).filter(ScheduleConfig.workspace_id.in_(workspace_ids)).delete(synchronize_session=False)
        db.query(SocialAccount).filter(SocialAccount.workspace_id.in_(workspace_ids)).delete(synchronize_session=False)
        db.query(ClientAccess).filter(ClientAccess.workspace_id.in_(workspace_ids)).delete(synchronize_session=False)

    db.query(AudienceContact).filter(AudienceContact.org_id == org.id).delete(synchronize_session=False)
    db.query(SuppressionEntry).filter(SuppressionEntry.org_id == org.id).delete(synchronize_session=False)

    db.delete(org)
    db.commit()


def _check_portal_plan_gate(db: Session, org: Organization, workspace: Workspace) -> None:
    """Enforces client-portal plan gating for client-access invites."""
    limits = PLANS[org.plan]
    if not limits["client_portal"]:
        raise HTTPException(
            status_code=402, detail=f"Plan '{org.plan}' does not include the client portal. Upgrade to continue."
        )
    if org.plan == "starter":
        oldest = db.query(Workspace).filter(Workspace.org_id == org.id).order_by(Workspace.created_at).first()
        if oldest is None or oldest.id != workspace.id:
            raise HTTPException(
                status_code=402,
                detail="Plan 'starter' includes the client portal for your oldest workspace only. Upgrade to agency for more.",
            )
