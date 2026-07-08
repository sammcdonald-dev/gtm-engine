import datetime as dt

from apscheduler.schedulers.background import BackgroundScheduler

from .db import SessionLocal
from .models import Campaign, Contact, ContentItem, Organization, OutreachMessage, Workspace
from .providers.email import email_provider
from .providers.llm import llm_provider
from .providers.publisher import NotConfigured, get_publisher
from .schemas import NEEDS_PUBLISH_KIT_MARKER
from .services import audience_service, deliverability_service

scheduler = BackgroundScheduler()


def publish_due_content():
    db = SessionLocal()
    try:
        now = dt.datetime.utcnow()
        items = db.query(ContentItem).filter(
            ContentItem.status == "scheduled", ContentItem.scheduled_at <= now
        ).all()
        for item in items:
            publisher = get_publisher(item.platform)
            try:
                item.status = "publishing"
                db.commit()
                url = publisher.publish(item)
                item.platform_url = url
                item.status = "published"
                item.published_at = dt.datetime.utcnow()
            except NotConfigured as e:
                # No connected/configured publisher for this platform: fall back to the
                # copy-paste publish kit flow (see GET /content/{id}/publish-kit). We reuse
                # the existing `error` text field to carry this marker rather than adding a
                # new column, since it's otherwise unused while status == "approved".
                item.status = "approved"
                item.error = f"{NEEDS_PUBLISH_KIT_MARKER}{e}"
            except Exception as e:
                item.status = "failed"
                item.error = str(e)
            db.commit()
    finally:
        db.close()


def poll_replies():
    if not getattr(email_provider, "supports_replies", False):
        return
    db = SessionLocal()
    try:
        replies = email_provider.fetch_replies()
        for r in replies:
            contact = db.query(Contact).filter(Contact.email == r.get("from")).first()
            if not contact:
                continue
            if deliverability_service.detect_bounce(r):
                contact.status = "bounced"
                campaign = db.get(Campaign, contact.campaign_id)
                workspace = db.get(Workspace, campaign.workspace_id) if campaign else None
                if workspace:
                    deliverability_service.suppress(db, workspace.org_id, contact.email, "bounced")
                db.commit()
                continue
            classification = llm_provider.classify_reply(r.get("body", ""))
            msg = OutreachMessage(
                campaign_id=contact.campaign_id,
                contact_id=contact.id,
                direction="inbound",
                subject=r.get("subject"),
                body=r.get("body"),
                status="received",
                classification=classification,
                sent_at=dt.datetime.utcnow(),
            )
            db.add(msg)
            if classification in ("interested", "not_interested"):
                contact.status = classification
            elif contact.status == "sent":
                contact.status = "replied"
            db.commit()

            if classification == "interested":
                campaign = db.get(Campaign, contact.campaign_id)
                workspace = db.get(Workspace, campaign.workspace_id) if campaign else None
                org = db.get(Organization, workspace.org_id) if workspace else None
                if org is not None:
                    # Single write path for AudienceContact — see
                    # audience_service.record_interested_contact. Suppression
                    # always wins, checked inside the hook.
                    audience_service.record_interested_contact(db, org, workspace, contact)
    finally:
        db.close()


def start_scheduler():
    if scheduler.running:
        return
    scheduler.add_job(publish_due_content, "interval", minutes=1, id="publish_due_content", replace_existing=True)
    scheduler.add_job(poll_replies, "interval", minutes=5, id="poll_replies", replace_existing=True)
    scheduler.start()


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown(wait=False)
