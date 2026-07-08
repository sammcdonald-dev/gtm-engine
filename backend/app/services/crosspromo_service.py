from fastapi import BackgroundTasks, HTTPException
from sqlalchemy.orm import Session

from ..models import Contact, Organization, User, Workspace
from ..schemas import CampaignCreateIn, ContactIn, ContentCreateIn, CrossPromoIn, CrossPromoOut
from ..services import audience_service, content_service, outreach_service


def create_crosspromo(
    db: Session, org: Organization, user: User, payload: CrossPromoIn, background_tasks: BackgroundTasks
) -> CrossPromoOut:
    """Portfolio-operator moat: promote workspace A's product to workspace B's
    audience. Only assembles inputs — actual creation goes through the normal
    content_service.create_content + outreach_service.create_campaign/add_contacts
    functions verbatim, so drafts land in the standard review queue and nothing
    auto-sends."""
    source_ws = _get_owned_workspace(db, org, payload.source_workspace_id)
    target_ws = _get_owned_workspace(db, org, payload.target_workspace_id)

    angle = payload.angle or f"Cross-promote {target_ws.name} to the {source_ws.name} audience"
    prompt = f"Audience of {source_ws.name}, promoting {target_ws.name}. Angle: {angle}"

    content_item = content_service.create_content(
        db, org, target_ws, user,
        ContentCreateIn(title=f"Cross-promo: {target_ws.name} for {source_ws.name} audience", prompt=prompt, kind="short_video"),
        background_tasks,
    )

    campaign = outreach_service.create_campaign(
        db, source_ws, user,
        CampaignCreateIn(
            name=f"Cross-promo: {target_ws.name}",
            goal=f"Introduce {target_ws.name} to {source_ws.name}'s audience",
            email_subject_template=f"Thought you'd like {target_ws.name}, {{name}}",
            email_body_template=f"Hi {{name}},\n\nGiven your interest in {source_ws.name}, wanted to introduce {target_ws.name} — {angle}\n\nBest,",
        ),
    )

    audience = audience_service.audience_minus_suppressed(db, org, source_ws.id)
    for contact in audience:
        db.add(Contact(
            campaign_id=campaign.id,
            name=contact.name,
            company=contact.company,
            email=contact.email,
        ))
    db.commit()

    return CrossPromoOut(content_item=content_item, campaign=campaign)


def _get_owned_workspace(db: Session, org: Organization, workspace_id: int) -> Workspace:
    workspace = db.get(Workspace, workspace_id)
    if workspace is None or workspace.org_id != org.id:
        raise HTTPException(status_code=404, detail="Workspace not found")
    return workspace
