import datetime as dt
import hashlib
import secrets

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..config import settings
from ..gtm.templates import get_template
from ..models import Campaign, ClientAccess, ContentItem, Organization, ScheduleConfig, Workspace
from ..plans import enforce_limit
from ..schemas import ClientAccessInviteIn, WorkspaceCreateIn, WorkspaceUpdateIn
from ..services.org_service import _check_portal_plan_gate

CLIENT_ACCESS_EXPIRE_DAYS = 7


def list_workspaces(db: Session, org: Organization) -> list[Workspace]:
    return db.query(Workspace).filter(Workspace.org_id == org.id).order_by(Workspace.created_at).all()


def create_workspace(db: Session, org: Organization, payload: WorkspaceCreateIn) -> Workspace:
    from ..models import User

    owner = db.get(User, org.owner_id)
    owner_verified = owner is not None and owner.verified_at is not None
    current_count = db.query(Workspace).filter(Workspace.org_id == org.id).count()
    enforce_limit(org, "max_workspaces", current_count, owner_verified)

    workspace = Workspace(org_id=org.id, name=payload.name, kind=payload.kind)
    db.add(workspace)
    db.commit()
    db.refresh(workspace)

    template = get_template(payload.template)
    if template:
        _apply_template(db, org, workspace, template)
    return workspace


def _apply_template(db: Session, org: Organization, workspace: Workspace, template: dict) -> None:
    """One place templates are applied — schedule defaults + starter content
    prompts + a campaign skeleton. Consumed only from create_workspace (and
    the lead-conversion flow in lead_service.attach_lead_to_org, which reuses
    the starter-content half via _seed_starter_content)."""
    schedule_defaults = template.get("schedule_defaults") or {}
    if schedule_defaults:
        db.add(ScheduleConfig(workspace_id=workspace.id, user_id=org.owner_id, **schedule_defaults))

    _seed_starter_content(db, workspace, org.owner_id, template)

    skeleton = template.get("campaign_skeleton")
    if skeleton:
        db.add(Campaign(workspace_id=workspace.id, user_id=org.owner_id, status="draft", **skeleton))

    db.commit()


def _seed_starter_content(db: Session, workspace: Workspace, user_id: int, template: dict) -> None:
    for prompt in template.get("starter_prompts", []):
        db.add(ContentItem(
            workspace_id=workspace.id,
            user_id=user_id,
            title=prompt["title"],
            prompt=prompt["prompt"],
            kind=prompt["kind"],
            status="draft",
        ))
    db.commit()


def update_workspace(db: Session, org: Organization, workspace_id: int, payload: WorkspaceUpdateIn) -> Workspace:
    workspace = _get_owned_workspace(db, org, workspace_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(workspace, field, value)
    db.commit()
    db.refresh(workspace)
    return workspace


def delete_workspace(db: Session, org: Organization, workspace_id: int) -> None:
    workspace = _get_owned_workspace(db, org, workspace_id)
    total = db.query(Workspace).filter(Workspace.org_id == org.id).count()
    if total <= 1:
        raise HTTPException(status_code=400, detail="Cannot delete the last workspace in an organization")
    db.delete(workspace)
    db.commit()


def _get_owned_workspace(db: Session, org: Organization, workspace_id: int) -> Workspace:
    workspace = db.get(Workspace, workspace_id)
    if workspace is None or workspace.org_id != org.id:
        raise HTTPException(status_code=404, detail="Workspace not found")
    return workspace


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def invite_client(db: Session, org: Organization, workspace_id: int, payload: ClientAccessInviteIn) -> dict:
    workspace = _get_owned_workspace(db, org, workspace_id)
    _check_portal_plan_gate(db, org, workspace)

    token = secrets.token_urlsafe(32)
    token_hash = _hash_token(token)
    expires_at = dt.datetime.utcnow() + dt.timedelta(days=CLIENT_ACCESS_EXPIRE_DAYS)

    client_access = (
        db.query(ClientAccess)
        .filter(ClientAccess.workspace_id == workspace.id, ClientAccess.email == payload.email)
        .first()
    )
    if client_access is None:
        client_access = ClientAccess(workspace_id=workspace.id, email=payload.email, name=payload.name)
        db.add(client_access)
    else:
        client_access.name = payload.name or client_access.name
    client_access.token_hash = token_hash
    client_access.expires_at = expires_at
    db.commit()
    db.refresh(client_access)

    invite_link = f"{settings.FRONTEND_URL}/portal/auth?token={token}"
    return {"client_access": client_access, "invite_link": invite_link}


def list_client_access(db: Session, org: Organization, workspace_id: int) -> list[ClientAccess]:
    workspace = _get_owned_workspace(db, org, workspace_id)
    return (
        db.query(ClientAccess)
        .filter(ClientAccess.workspace_id == workspace.id)
        .order_by(ClientAccess.created_at.desc())
        .all()
    )


def revoke_client_access(db: Session, org: Organization, workspace_id: int, client_access_id: int) -> None:
    workspace = _get_owned_workspace(db, org, workspace_id)
    client_access = db.get(ClientAccess, client_access_id)
    if client_access is None or client_access.workspace_id != workspace.id:
        raise HTTPException(status_code=404, detail="Client access not found")
    db.delete(client_access)
    db.commit()


def auth_client_by_token(db: Session, token: str) -> str:
    """Looks up ClientAccess by hashed token, validates expiry, issues a portal JWT."""
    from ..auth import create_portal_token

    token_hash = _hash_token(token)
    client_access = db.query(ClientAccess).filter(ClientAccess.token_hash == token_hash).first()
    if client_access is None:
        raise HTTPException(status_code=401, detail="Invalid or expired invite link")
    if client_access.expires_at < dt.datetime.utcnow():
        raise HTTPException(status_code=401, detail="Invite link has expired")
    client_access.last_seen_at = dt.datetime.utcnow()
    db.commit()
    return create_portal_token(client_access.id, client_access.workspace_id)
