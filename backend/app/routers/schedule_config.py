from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import ScheduleConfigIn, ScheduleConfigOut
from ..services import schedule_service
from ..tenancy import CurrentWorkspace

router = APIRouter(tags=["schedule-config"])


@router.get("/schedule-config", response_model=ScheduleConfigOut)
def get_schedule_config(ws: CurrentWorkspace, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return schedule_service.get_or_create(db, ws, user)


@router.put("/schedule-config", response_model=ScheduleConfigOut)
def update_schedule_config(
    payload: ScheduleConfigIn,
    ws: CurrentWorkspace,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return schedule_service.update(db, ws, user, payload)
