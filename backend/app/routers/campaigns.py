from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import CampaignCreateIn, CampaignOut, SendCampaignIn
from ..services import export_service, outreach_service, workspace_service
from ..tenancy import CurrentOrg, CurrentWorkspace

router = APIRouter(tags=["campaigns"])


@router.post("/campaigns", response_model=CampaignOut)
def create_campaign(
    payload: CampaignCreateIn,
    ws: CurrentWorkspace,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return outreach_service.create_campaign(db, ws, user, payload)


@router.get("/campaigns", response_model=list[CampaignOut])
def list_campaigns(ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return outreach_service.list_campaigns(db, ws)


@router.get("/campaigns/{campaign_id}")
def get_campaign(campaign_id: int, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return outreach_service.get_campaign_detail(db, ws, campaign_id)


@router.post("/campaigns/{campaign_id}/contacts")
async def add_contacts(campaign_id: int, request: Request, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return await outreach_service.add_contacts(db, ws, campaign_id, request)


@router.post("/campaigns/{campaign_id}/send")
def send_campaign(
    campaign_id: int, payload: SendCampaignIn, org: CurrentOrg, ws: CurrentWorkspace, db: Session = Depends(get_db)
):
    return outreach_service.send_campaign(db, org, ws, campaign_id, payload.limit)


@router.get("/campaigns/{campaign_id}/report")
def campaign_report(campaign_id: int, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return outreach_service.campaign_report(db, ws, campaign_id)


@router.get("/campaigns/{campaign_id}/contacts/export.csv")
def export_contacts(campaign_id: int, workspace_id: int, org: CurrentOrg, db: Session = Depends(get_db)):
    # Browser-nav download (<a href>), so auth flows through CurrentOrg's
    # ?token= fallback (see deps.get_current_user) instead of X-Workspace-Id.
    ws = workspace_service._get_owned_workspace(db, org, workspace_id)
    return export_service.export_contacts_csv(db, ws, campaign_id)


@router.get("/campaigns/{campaign_id}/results/export.csv")
def export_results(campaign_id: int, workspace_id: int, org: CurrentOrg, db: Session = Depends(get_db)):
    ws = workspace_service._get_owned_workspace(db, org, workspace_id)
    return export_service.export_campaign_results_csv(db, ws, campaign_id)
