from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Organization
from ..schemas import OrgDeleteIn, OrganizationOut, OrgMeOut, OrgMetricsOut, OrgUpdateIn, WorkspaceDashboardOut
from ..services import metrics_service, org_service
from ..tenancy import CurrentOrg, require_org_role

router = APIRouter(prefix="/orgs", tags=["orgs"])


@router.get("/me", response_model=OrgMeOut)
def get_my_org(org: CurrentOrg, db: Session = Depends(get_db)):
    return org_service.get_org_summary(db, org)


@router.patch("/me", response_model=OrganizationOut)
def update_my_org(
    payload: OrgUpdateIn,
    db: Session = Depends(get_db),
    org: Organization = Depends(require_org_role("owner", "admin")),
):
    return org_service.update_org(db, org, payload)


@router.delete("/me")
def delete_my_org(
    payload: OrgDeleteIn,
    db: Session = Depends(get_db),
    org: Organization = Depends(require_org_role("owner")),
):
    org_service.delete_org(db, org, payload.confirmation)
    return {"deleted": True}


@router.get("/dashboard", response_model=list[WorkspaceDashboardOut])
def get_org_dashboard(org: CurrentOrg, db: Session = Depends(get_db)):
    return org_service.get_org_dashboard(db, org)


@router.get("/metrics", response_model=OrgMetricsOut)
def get_org_metrics(org: CurrentOrg, weeks: int = 8, db: Session = Depends(get_db)):
    return metrics_service.get_org_metrics(db, org, weeks)
