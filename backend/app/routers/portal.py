from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Organization
from ..schemas import (
    ApproveRejectWithCommentIn,
    CommentOut,
    ContentOut,
    PortalAuthOut,
    PortalMeOut,
    RejectWithCommentIn,
)
from ..services import branding_service, content_service, report_service, workspace_service
from ..tenancy import CurrentPortalClient

router = APIRouter(prefix="/portal", tags=["portal"])


@router.get("/auth", response_model=PortalAuthOut)
def portal_auth(token: str, db: Session = Depends(get_db)):
    portal_token = workspace_service.auth_client_by_token(db, token)
    return PortalAuthOut(token=portal_token)


@router.get("/me", response_model=PortalMeOut)
def portal_me(current: CurrentPortalClient, db: Session = Depends(get_db)):
    client_access, workspace = current
    org = db.get(Organization, workspace.org_id)
    branding = branding_service.merge_branding(org, workspace)
    return PortalMeOut(
        workspace={"id": workspace.id, "name": workspace.name, "kind": workspace.kind},
        branding=branding,
        client={"email": client_access.email, "name": client_access.name},
    )


@router.get("/content", response_model=list[ContentOut])
def portal_content(current: CurrentPortalClient, status: str | None = None, db: Session = Depends(get_db)):
    _, workspace = current
    return content_service.list_content(db, workspace, status)


@router.post("/content/{item_id}/approve", response_model=ContentOut)
def portal_approve(item_id: int, payload: ApproveRejectWithCommentIn, current: CurrentPortalClient, db: Session = Depends(get_db)):
    client_access, workspace = current
    out = content_service.approve_content(db, workspace, item_id, payload.scheduled_at)
    if payload.comment:
        content_service.add_comment(db, workspace, item_id, "client", client_access.name or client_access.email, payload.comment)
    return out


@router.post("/content/{item_id}/reject", response_model=ContentOut)
def portal_reject(item_id: int, payload: RejectWithCommentIn, current: CurrentPortalClient, db: Session = Depends(get_db)):
    client_access, workspace = current
    out = content_service.reject_content(db, workspace, item_id, payload.reason)
    if payload.comment:
        content_service.add_comment(db, workspace, item_id, "client", client_access.name or client_access.email, payload.comment)
    return out


@router.get("/content/{item_id}/comments", response_model=list[CommentOut])
def portal_comments(item_id: int, current: CurrentPortalClient, db: Session = Depends(get_db)):
    _, workspace = current
    return content_service.list_comments(db, workspace, item_id)


@router.get("/report")
def portal_report(current: CurrentPortalClient, month: str | None = None, db: Session = Depends(get_db)):
    _, workspace = current
    return report_service.generate_report(db, workspace, month)
