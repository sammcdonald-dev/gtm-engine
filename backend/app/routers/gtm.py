from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import GTMPlanCreateIn, GTMPlanOut
from ..services import gtm_service
from ..tenancy import CurrentWorkspace

router = APIRouter(tags=["gtm"])


@router.post("/gtm/plans", response_model=GTMPlanOut)
def create_plan(
    payload: GTMPlanCreateIn,
    ws: CurrentWorkspace,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return gtm_service.create_plan(db, ws, user, payload)


@router.get("/gtm/plans", response_model=list[GTMPlanOut])
def list_plans(ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return gtm_service.list_plans(db, ws)


@router.get("/gtm/plans/{plan_id}", response_model=GTMPlanOut)
def get_plan(plan_id: int, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return gtm_service.get_plan(db, ws, plan_id)
