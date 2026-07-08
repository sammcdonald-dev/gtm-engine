from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import AudienceContactOut, AudienceImportOut, CrossPromoIn, CrossPromoOut
from ..services import audience_service, crosspromo_service, export_service
from ..tenancy import CurrentOrg, CurrentWorkspace

router = APIRouter(tags=["audience"])


@router.get("/audience", response_model=list[AudienceContactOut])
def list_audience(org: CurrentOrg, tag: str | None = None, source_workspace: int | None = None, db: Session = Depends(get_db)):
    return audience_service.list_audience(db, org, tag, source_workspace)


@router.post("/audience/import", response_model=AudienceImportOut)
async def import_audience(org: CurrentOrg, ws: CurrentWorkspace, request: Request, db: Session = Depends(get_db)):
    content_type = request.headers.get("content-type", "")
    if "multipart/form-data" in content_type:
        form = await request.form()
        upload = form.get("file")
        if upload is None:
            raise HTTPException(status_code=400, detail="Provide a CSV file")
        raw = (await upload.read()).decode("utf-8", errors="ignore")
    else:
        raw = (await request.body()).decode("utf-8", errors="ignore")
    return audience_service.import_csv(db, org, ws, raw)


@router.get("/audience/export.csv")
def export_audience(org: CurrentOrg, db: Session = Depends(get_db)):
    return export_service.export_audience_csv(db, org)


@router.post("/crosspromo", response_model=CrossPromoOut)
def create_crosspromo(
    payload: CrossPromoIn,
    org: CurrentOrg,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return crosspromo_service.create_crosspromo(db, org, user, payload, background_tasks)
