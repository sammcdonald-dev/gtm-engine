from fastapi import APIRouter, Depends
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Organization
from ..schemas import (
    ClientAccessInviteIn,
    ClientAccessInviteOut,
    ClientAccessOut,
    DomainVerificationOut,
    WorkspaceCreateIn,
    WorkspaceOut,
    WorkspaceUpdateIn,
)
from ..services import deliverability_service, report_service, workspace_service
from ..tenancy import CurrentOrg, CurrentWorkspace, require_org_role

router = APIRouter(prefix="/workspaces", tags=["workspaces"])


@router.get("", response_model=list[WorkspaceOut])
def list_workspaces(org: CurrentOrg, db: Session = Depends(get_db)):
    return workspace_service.list_workspaces(db, org)


@router.post("", response_model=WorkspaceOut)
def create_workspace(payload: WorkspaceCreateIn, org: CurrentOrg, db: Session = Depends(get_db)):
    return workspace_service.create_workspace(db, org, payload)


@router.patch("/{workspace_id}", response_model=WorkspaceOut)
def update_workspace(workspace_id: int, payload: WorkspaceUpdateIn, org: CurrentOrg, db: Session = Depends(get_db)):
    return workspace_service.update_workspace(db, org, workspace_id, payload)


@router.delete("/{workspace_id}")
def delete_workspace(
    workspace_id: int,
    db: Session = Depends(get_db),
    org: Organization = Depends(require_org_role("owner", "admin")),
):
    workspace_service.delete_workspace(db, org, workspace_id)
    return {"deleted": True}


@router.post("/{workspace_id}/client-access", response_model=ClientAccessInviteOut)
def invite_client(
    workspace_id: int,
    payload: ClientAccessInviteIn,
    db: Session = Depends(get_db),
    org: Organization = Depends(require_org_role("owner", "admin")),
):
    return workspace_service.invite_client(db, org, workspace_id, payload)


@router.get("/{workspace_id}/client-access", response_model=list[ClientAccessOut])
def list_client_access(
    workspace_id: int,
    db: Session = Depends(get_db),
    org: Organization = Depends(require_org_role("owner", "admin")),
):
    return workspace_service.list_client_access(db, org, workspace_id)


@router.delete("/{workspace_id}/client-access/{client_access_id}")
def revoke_client_access(
    workspace_id: int,
    client_access_id: int,
    db: Session = Depends(get_db),
    org: Organization = Depends(require_org_role("owner", "admin")),
):
    workspace_service.revoke_client_access(db, org, workspace_id, client_access_id)
    return {"revoked": True}


@router.post("/{workspace_id}/verify-domain", response_model=DomainVerificationOut)
def verify_domain(workspace_id: int, org: CurrentOrg, db: Session = Depends(get_db)):
    workspace = workspace_service._get_owned_workspace(db, org, workspace_id)
    return deliverability_service.verify_domain(db, workspace)


@router.get("/{workspace_id}/report")
def get_report(workspace_id: int, org: CurrentOrg, month: str | None = None, db: Session = Depends(get_db)):
    workspace = workspace_service._get_owned_workspace(db, org, workspace_id)
    return report_service.generate_report(db, workspace, month)


@router.get("/{workspace_id}/report.html", response_class=HTMLResponse)
def get_report_html(workspace_id: int, org: CurrentOrg, month: str | None = None, db: Session = Depends(get_db)):
    workspace = workspace_service._get_owned_workspace(db, org, workspace_id)
    return report_service.render_report_html(db, org, workspace, month)
