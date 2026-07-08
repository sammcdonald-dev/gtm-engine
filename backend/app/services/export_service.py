import csv
import io

from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..models import AudienceContact, Campaign, Contact, Organization, OutreachMessage, Workspace


def _csv_response(rows: list[dict], fieldnames: list[str], filename: str) -> StreamingResponse:
    """One shared CSV helper — every export endpoint (contacts, audience,
    campaign results) goes through this so formatting stays consistent."""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=fieldnames)
    writer.writeheader()
    for row in rows:
        writer.writerow(row)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def export_contacts_csv(db: Session, workspace: Workspace, campaign_id: int) -> StreamingResponse:
    campaign = db.get(Campaign, campaign_id)
    if campaign is None or campaign.workspace_id != workspace.id:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Campaign not found")
    contacts = db.query(Contact).filter(Contact.campaign_id == campaign.id).all()
    rows = [
        {"name": c.name, "company": c.company, "email": c.email, "website": c.website, "status": c.status}
        for c in contacts
    ]
    return _csv_response(rows, ["name", "company", "email", "website", "status"], f"contacts_{campaign.id}.csv")


def export_audience_csv(db: Session, org: Organization) -> StreamingResponse:
    contacts = db.query(AudienceContact).filter(AudienceContact.org_id == org.id).all()
    rows = [
        {
            "email": c.email,
            "name": c.name,
            "company": c.company,
            "source_workspace_id": c.source_workspace_id,
            "tags": ",".join(c.tags or []),
        }
        for c in contacts
    ]
    return _csv_response(rows, ["email", "name", "company", "source_workspace_id", "tags"], "audience.csv")


def export_campaign_results_csv(db: Session, workspace: Workspace, campaign_id: int) -> StreamingResponse:
    campaign = db.get(Campaign, campaign_id)
    if campaign is None or campaign.workspace_id != workspace.id:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Campaign not found")
    messages = db.query(OutreachMessage).filter(OutreachMessage.campaign_id == campaign.id).all()
    rows = [
        {
            "contact_id": m.contact_id,
            "direction": m.direction,
            "subject": m.subject,
            "status": m.status,
            "classification": m.classification,
            "sent_at": m.sent_at.isoformat() if m.sent_at else None,
        }
        for m in messages
    ]
    return _csv_response(
        rows, ["contact_id", "direction", "subject", "status", "classification", "sent_at"],
        f"campaign_results_{campaign.id}.csv",
    )
