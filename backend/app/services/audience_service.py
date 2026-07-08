import csv
import io

from sqlalchemy.orm import Session

from ..models import AudienceContact, Contact, Organization, SuppressionEntry, Workspace
from ..schemas import AudienceContactOut


def list_audience(db: Session, org: Organization, tag: str | None, source_workspace: int | None) -> list[AudienceContactOut]:
    q = db.query(AudienceContact).filter(AudienceContact.org_id == org.id)
    if source_workspace is not None:
        q = q.filter(AudienceContact.source_workspace_id == source_workspace)
    contacts = q.order_by(AudienceContact.created_at.desc()).all()
    if tag:
        contacts = [c for c in contacts if tag in (c.tags or [])]
    return [AudienceContactOut.model_validate(c) for c in contacts]


def upsert_contact(
    db: Session,
    org: Organization,
    email: str,
    name: str | None = None,
    company: str | None = None,
    source_workspace_id: int | None = None,
    tags: list[str] | None = None,
) -> tuple[AudienceContact, bool]:
    """Single write path for AudienceContact. Returns (contact, was_created).
    Called by the manual CSV import endpoint AND the interested-reply hook —
    never insert AudienceContact anywhere else."""
    email = email.strip().lower()
    existing = (
        db.query(AudienceContact)
        .filter(AudienceContact.org_id == org.id, AudienceContact.email == email)
        .first()
    )
    if existing is not None:
        existing.name = name or existing.name
        existing.company = company or existing.company
        if tags:
            existing.tags = sorted(set((existing.tags or [])) | set(tags))
        db.commit()
        db.refresh(existing)
        return existing, False

    contact = AudienceContact(
        org_id=org.id,
        email=email,
        name=name,
        company=company,
        source_workspace_id=source_workspace_id,
        tags=tags or [],
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact, True


def import_csv(db: Session, org: Organization, workspace: Workspace, raw_csv: str) -> dict:
    reader = csv.DictReader(io.StringIO(raw_csv))
    count = 0
    deduped = 0
    for row in reader:
        email = (row.get("email") or "").strip()
        if not email:
            continue
        tags = [t.strip() for t in (row.get("tags") or "").split(",") if t.strip()]
        _, created = upsert_contact(
            db, org,
            email=email,
            name=row.get("name"),
            company=row.get("company"),
            source_workspace_id=workspace.id,
            tags=tags,
        )
        count += 1
        if not created:
            deduped += 1
    return {"count": count, "deduped": deduped}


def record_interested_contact(db: Session, org: Organization, workspace: Workspace, contact: Contact) -> None:
    """Auto-create hook: called when an outreach contact's reply is classified
    `interested` (see app/scheduler.py poll_replies). Suppression always wins —
    never add a suppressed email to the audience graph."""
    from ..services import deliverability_service

    if deliverability_service.is_suppressed(db, org.id, contact.email):
        return
    upsert_contact(
        db, org,
        email=contact.email,
        name=contact.name,
        company=contact.company,
        source_workspace_id=workspace.id,
        tags=["interested"],
    )


def audience_minus_suppressed(db: Session, org: Organization, source_workspace_id: int) -> list[AudienceContact]:
    contacts = (
        db.query(AudienceContact)
        .filter(AudienceContact.org_id == org.id, AudienceContact.source_workspace_id == source_workspace_id)
        .all()
    )
    suppressed_emails = {
        s.email for s in db.query(SuppressionEntry.email).filter(SuppressionEntry.org_id == org.id)
    }
    return [c for c in contacts if c.email not in suppressed_emails]
