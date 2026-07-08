from fastapi import HTTPException
from fastapi.responses import FileResponse, RedirectResponse
from sqlalchemy.orm import Session

from ..models import Asset, User, Workspace
from ..schemas import AssetOut
from ..storage import storage


def _kind_from_content_type(content_type: str | None) -> str:
    if not content_type:
        return "image"
    if content_type.startswith("video"):
        return "video"
    if content_type.startswith("audio"):
        return "audio"
    return "image"


def upload_asset(db: Session, workspace: Workspace, user: User, filename: str, content_type: str | None, data: bytes) -> AssetOut:
    key, url = storage.save(filename, data)
    asset = Asset(
        workspace_id=workspace.id,
        user_id=user.id,
        kind=_kind_from_content_type(content_type),
        filename=filename,
        storage_key=key,
        storage_backend=storage.backend,
        url=url,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return AssetOut.model_validate(asset)


def list_assets(db: Session, workspace: Workspace) -> list[AssetOut]:
    assets = db.query(Asset).filter(Asset.workspace_id == workspace.id).order_by(Asset.created_at.desc()).all()
    return [AssetOut.model_validate(a) for a in assets]


def get_asset_file(db: Session, workspace: Workspace, asset_id: int):
    asset = db.get(Asset, asset_id)
    if asset is None or asset.workspace_id != workspace.id:
        raise HTTPException(status_code=404, detail="Asset not found")

    if asset.storage_backend == "local" and hasattr(storage, "full_path"):
        return FileResponse(storage.full_path(asset.storage_key), filename=asset.filename)

    if asset.url:
        return RedirectResponse(asset.url)

    raise HTTPException(status_code=404, detail="Asset file unavailable")
