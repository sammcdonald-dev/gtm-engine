from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import SocialAccountOut
from ..services import social_service
from ..tenancy import CurrentWorkspace

router = APIRouter(prefix="/social", tags=["social"])


@router.get("", response_model=list[SocialAccountOut])
def list_social_accounts(ws: CurrentWorkspace, db: Session = Depends(get_db)):
    return social_service.list_social_accounts(db, ws)


@router.get("/youtube/auth-url")
def youtube_auth_url(ws: CurrentWorkspace):
    return social_service.build_youtube_auth_url(ws)


@router.get("/youtube/callback", response_model=SocialAccountOut)
def youtube_callback(
    code: str,
    state: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return social_service.handle_youtube_callback(db, code, state, user)


@router.delete("/{account_id}")
def disconnect_social(account_id: int, ws: CurrentWorkspace, db: Session = Depends(get_db)):
    social_service.disconnect_social_account(db, ws, account_id)
    return {"disconnected": True}
