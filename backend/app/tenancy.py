import datetime as dt
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .auth import decode_access_token, decode_portal_token
from .db import get_db
from .deps import get_current_user
from .models import ClientAccess, Membership, Organization, User, Workspace


def get_current_org(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Organization:
    """MVP: users belong to exactly one org, via their membership."""
    membership = db.query(Membership).filter(Membership.user_id == user.id).first()
    if membership is None:
        raise HTTPException(status_code=403, detail="User has no organization membership")
    org = db.get(Organization, membership.org_id)
    if org is None:
        raise HTTPException(status_code=403, detail="Organization not found")
    return org


def get_current_workspace(
    org: Annotated[Organization, Depends(get_current_org)],
    db: Annotated[Session, Depends(get_db)],
    x_workspace_id: str | None = Header(default=None),
) -> Workspace:
    if x_workspace_id is None:
        raise HTTPException(status_code=400, detail="X-Workspace-Id header is required")
    try:
        workspace_id = int(x_workspace_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="X-Workspace-Id must be an integer")
    workspace = db.get(Workspace, workspace_id)
    if workspace is None or workspace.org_id != org.id:
        raise HTTPException(status_code=403, detail="Workspace does not belong to your organization")
    return workspace


CurrentOrg = Annotated[Organization, Depends(get_current_org)]
CurrentWorkspace = Annotated[Workspace, Depends(get_current_workspace)]


def require_org_role(*allowed_roles: str):
    """Dependency factory: 403s unless the current user's membership role is in allowed_roles."""

    def check(
        user: Annotated[User, Depends(get_current_user)],
        org: Annotated[Organization, Depends(get_current_org)],
        db: Annotated[Session, Depends(get_db)],
    ) -> Organization:
        membership = (
            db.query(Membership).filter(Membership.user_id == user.id, Membership.org_id == org.id).first()
        )
        if membership is None or membership.role not in allowed_roles:
            raise HTTPException(status_code=403, detail=f"Requires one of roles: {', '.join(allowed_roles)}")
        return org

    return check


portal_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_portal_client(
    creds: HTTPAuthorizationCredentials | None = Depends(portal_bearer_scheme),
    db: Session = Depends(get_db),
) -> tuple[ClientAccess, Workspace]:
    if creds is None:
        raise HTTPException(status_code=401, detail="Not authenticated")
    claims = decode_portal_token(creds.credentials)
    if claims is None:
        raise HTTPException(status_code=401, detail="Invalid or expired portal token")
    client_access = db.get(ClientAccess, claims["client_access_id"])
    if client_access is None or client_access.workspace_id != claims["workspace_id"]:
        raise HTTPException(status_code=401, detail="Invalid portal token")
    if client_access.expires_at < dt.datetime.utcnow():
        raise HTTPException(status_code=401, detail="Portal access expired")
    workspace = db.get(Workspace, client_access.workspace_id)
    if workspace is None:
        raise HTTPException(status_code=401, detail="Workspace not found")
    return client_access, workspace


CurrentPortalClient = Annotated[tuple[ClientAccess, Workspace], Depends(get_current_portal_client)]


optional_bearer_scheme = HTTPBearer(auto_error=False)


def get_workspace_for_app_or_portal(
    creds: HTTPAuthorizationCredentials | None = Depends(optional_bearer_scheme),
    db: Session = Depends(get_db),
    x_workspace_id: str | None = Header(default=None),
    token: str | None = Query(default=None),
) -> Workspace:
    """Resolves a workspace from EITHER an app-scoped JWT (+ X-Workspace-Id
    header, same rule as CurrentWorkspace) OR a portal-scoped JWT — used only
    by endpoints the frontend embeds as browser-navigated media (e.g.
    GET /assets/{id}/file, rendered via <img>/<video> src in both the authed
    app and the client portal), which can't attach an Authorization header
    and so also accept the same JWT via `?token=`. Never relaxes tenant
    isolation: whichever scope is used, the caller must still own/scope to
    the resolved workspace via the normal checks at the call site.
    """
    raw_token = creds.credentials if creds is not None else token
    if raw_token is None:
        raise HTTPException(status_code=401, detail="Not authenticated")

    portal_claims = decode_portal_token(raw_token)
    if portal_claims is not None:
        workspace = db.get(Workspace, portal_claims["workspace_id"])
        if workspace is None:
            raise HTTPException(status_code=401, detail="Workspace not found")
        return workspace

    user_id = decode_access_token(raw_token)
    if user_id is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    if x_workspace_id is None:
        raise HTTPException(status_code=400, detail="X-Workspace-Id header is required")
    try:
        workspace_id = int(x_workspace_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="X-Workspace-Id must be an integer")
    membership = db.query(Membership).filter(Membership.user_id == user_id).first()
    if membership is None:
        raise HTTPException(status_code=403, detail="User has no organization membership")
    workspace = db.get(Workspace, workspace_id)
    if workspace is None or workspace.org_id != membership.org_id:
        raise HTTPException(status_code=403, detail="Workspace does not belong to your organization")
    return workspace


CurrentWorkspaceForMedia = Annotated[Workspace, Depends(get_workspace_for_app_or_portal)]
