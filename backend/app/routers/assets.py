from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import AssetOut
from ..services import asset_service
from ..tenancy import CurrentWorkspace, CurrentWorkspaceForMedia

router = APIRouter(tags=["assets"])


@router.post("/assets", response_model=AssetOut)
async def upload_asset(
    ws: CurrentWorkspace,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    data = await file.read()
    return asset_service.upload_asset(db, ws, user, file.filename, file.content_type, data)


@router.get("/assets", response_model=list[AssetOut])
def list_assets(ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return asset_service.list_assets(db, ws)


@router.get("/assets/{asset_id}/file")
def get_asset_file(asset_id: int, ws: CurrentWorkspaceForMedia, db: Session = Depends(get_db)):
    # Rendered as a plain <img>/<video> src in both the authed app and the
    # client portal (see PortalContentCard.tsx), so this accepts either an
    # app JWT or a portal JWT — see tenancy.get_workspace_for_app_or_portal.
    return asset_service.get_asset_file(db, ws, asset_id)
