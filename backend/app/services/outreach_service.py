import csv
import datetime as dt
import io

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import Campaign, Contact, Organization, OutreachMessage, User, Workspace
from ..providers.email import email_provider
from ..providers.llm import llm_provider
from ..schemas import CampaignCreateIn, CampaignOut, ContactIn
from ..services import deliverability_service


def _require_verified_org(db: Session, org: Organization) -> None:
    """Self-serve hardening: unverified orgs (owner hasn't clicked the
    verify-email link) are blocked from outreach sends."""
    from ..models import User

    owner = db.get(User, org.owner_id)
    if owner is None or owner.verified_at is None:
        raise HTTPException(status_code=403, detail="Verify your email before sending outreach campaigns")


def get_owned_campaign(db: Session, workspace: Workspace, campaign_id: int) -> Campaign:
    campaign = db.get(Campaign, campaign_id)
    if campaign is None or campaign.workspace_id != workspace.id:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return campaign


def create_campaign(db: Session, workspace: Workspace, user: User, payload: CampaignCreateIn) -> CampaignOut:
    campaign = Campaign(workspace_id=workspace.id, user_id=user.id, **payload.model_dump())
    db.add(campaign)
    db.commit()
    db.refresh(campaign)
    return CampaignOut.model_validate(campaign)


def list_campaigns(db: Session, workspace: Workspace) -> list[CampaignOut]:
    campaigns = (
        db.query(Campaign).filter(Campaign.workspace_id == workspace.id).order_by(Campaign.created_at.desc()).all()
    )
    return [CampaignOut.model_validate(c) for c in campaigns]


def get_campaign_detail(db: Session, workspace: Workspace, campaign_id: int) -> dict:
    campaign = get_owned_campaign(db, workspace, campaign_id)
    contacts = db.query(Contact).filter(Contact.campaign_id == campaign.id).all()
    messages = db.query(OutreachMessage).filter(OutreachMessage.campaign_id == campaign.id).all()
    return {
        **CampaignOut.model_validate(campaign).model_dump(),
        "stats": _stats(contacts, messages),
    }


async def add_contacts(db: Session, workspace: Workspace, campaign_id: int, request) -> dict:
    campaign = get_owned_campaign(db, workspace, campaign_id)
    added = 0
    content_type = request.headers.get("content-type", "")

    if "multipart/form-data" in content_type:
        form = await request.form()
        upload = form.get("file")
        if upload is None:
            raise HTTPException(status_code=400, detail="Provide a JSON array body or CSV file")
        raw = (await upload.read()).decode("utf-8", errors="ignore")
        reader = csv.DictReader(io.StringIO(raw))
        for row in reader:
            db.add(Contact(
                campaign_id=campaign.id,
                name=row.get("name"),
                company=row.get("company"),
                email=row.get("email"),
                website=row.get("website"),
                notes=row.get("notes"),
            ))
            added += 1
    else:
        payload = await request.json()
        contacts = [ContactIn(**c) for c in payload]
        for c in contacts:
            db.add(Contact(campaign_id=campaign.id, **c.model_dump()))
            added += 1

    if added == 0:
        raise HTTPException(status_code=400, detail="Provide a JSON array body or CSV file")
    db.commit()
    return {"count": added}


def send_campaign(db: Session, org: Organization, workspace: Workspace, campaign_id: int, limit: int | None) -> dict:
    _require_verified_org(db, org)
    campaign = get_owned_campaign(db, workspace, campaign_id)
    q = db.query(Contact).filter(Contact.campaign_id == campaign.id, Contact.status == "pending")
    if limit:
        q = q.limit(limit)
    contacts = q.all()

    cap = deliverability_service.daily_send_cap(db, org, workspace)
    sent_today = deliverability_service.count_sent_today(db, workspace)

    queued = 0
    skipped_suppressed = 0
    deferred_cap = 0
    for contact in contacts:
        if deliverability_service.is_suppressed(db, workspace.org_id, contact.email):
            contact.status = "suppressed"
            skipped_suppressed += 1
            continue
        if sent_today + queued >= cap:
            deferred_cap += 1
            continue

        contact_dict = {
            "name": contact.name or "there",
            "company": contact.company or "your company",
            "email": contact.email,
            "website": contact.website or "",
        }
        subject, body = llm_provider.personalize_email(
            campaign.email_subject_template or "", campaign.email_body_template or "", contact_dict
        )
        result = email_provider.send(contact.email, subject, body, org_id=workspace.org_id)
        db.add(OutreachMessage(
            campaign_id=campaign.id,
            contact_id=contact.id,
            direction="outbound",
            subject=subject,
            body=body,
            status=result["status"],
            sent_at=result.get("sent_at", dt.datetime.utcnow()),
        ))
        contact.status = "sent" if result["status"] in ("sent", "simulated") else "pending"
        queued += 1

    if campaign.status == "draft":
        campaign.status = "active"
    db.commit()
    return {"queued": queued, "skipped_suppressed": skipped_suppressed, "deferred_cap": deferred_cap}


def campaign_report(db: Session, workspace: Workspace, campaign_id: int) -> dict:
    campaign = get_owned_campaign(db, workspace, campaign_id)
    contacts = db.query(Contact).filter(Contact.campaign_id == campaign.id).all()
    messages = db.query(OutreachMessage).filter(OutreachMessage.campaign_id == campaign.id).all()
    replies = [m for m in messages if m.direction == "inbound"]
    return {
        "stats": _stats(contacts, messages),
        "messages": [
            {
                "id": m.id,
                "contact_id": m.contact_id,
                "direction": m.direction,
                "subject": m.subject,
                "body": m.body,
                "status": m.status,
                "classification": m.classification,
                "sent_at": m.sent_at,
            }
            for m in messages
        ],
        "classified_replies": [
            {"contact_id": m.contact_id, "classification": m.classification, "body": m.body}
            for m in replies
        ],
    }


def _stats(contacts: list[Contact], messages: list[OutreachMessage]) -> dict:
    sent = sum(1 for m in messages if m.direction == "outbound" and m.status in ("sent", "simulated"))
    replies = sum(1 for m in messages if m.direction == "inbound")
    interested = sum(1 for c in contacts if c.status == "interested")
    return {"sent": sent, "replies": replies, "interested": interested, "contacts": len(contacts)}
