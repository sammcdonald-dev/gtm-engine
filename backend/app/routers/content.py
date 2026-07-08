from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import (
    ApproveIn,
    CommentIn,
    CommentOut,
    ContentCreateIn,
    ContentOut,
    MarkPublishedIn,
    PublishKitOut,
    RegenerateIn,
    RejectIn,
)
from ..services import content_service
from ..tenancy import CurrentOrg, CurrentWorkspace

router = APIRouter(tags=["content"])


@router.post("/content", response_model=ContentOut)
def create_content(
    payload: ContentCreateIn,
    background_tasks: BackgroundTasks,
    org: CurrentOrg,
    ws: CurrentWorkspace,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return content_service.create_content(db, org, ws, user, payload, background_tasks)


@router.get("/content", response_model=list[ContentOut])
def list_content(ws: CurrentWorkspace, status: str | None = None, db: Session = Depends(get_db)):
    return content_service.list_content(db, ws, status)


@router.get("/content/{item_id}", response_model=ContentOut)
def get_content(item_id: int, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return content_service.get_content(db, ws, item_id)


@router.post("/content/{item_id}/approve", response_model=ContentOut)
def approve_content(item_id: int, payload: ApproveIn, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return content_service.approve_content(db, ws, item_id, payload.scheduled_at)


@router.post("/content/{item_id}/reject", response_model=ContentOut)
def reject_content(item_id: int, payload: RejectIn, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return content_service.reject_content(db, ws, item_id, payload.reason)


@router.post("/content/{item_id}/regenerate", response_model=ContentOut)
def regenerate_content(
    item_id: int,
    payload: RegenerateIn,
    background_tasks: BackgroundTasks,
    ws: CurrentWorkspace,
    db: Session = Depends(get_db),
):
    return content_service.regenerate_content(db, ws, item_id, payload.prompt, background_tasks)


@router.post("/content/{item_id}/mark-published", response_model=ContentOut)
def mark_published(item_id: int, payload: MarkPublishedIn, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return content_service.mark_published(db, ws, item_id, payload.platform_url)


@router.get("/content/{item_id}/publish-kit", response_model=PublishKitOut)
def get_publish_kit(item_id: int, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return content_service.get_publish_kit(db, ws, item_id)


@router.get("/content/{item_id}/comments", response_model=list[CommentOut])
def list_comments(item_id: int, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return content_service.list_comments(db, ws, item_id)


@router.post("/content/{item_id}/comments", response_model=CommentOut)
def add_comment(
    item_id: int,
    payload: CommentIn,
    ws: CurrentWorkspace,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return content_service.add_comment(db, ws, item_id, "agency", user.name or user.email, payload.body)
