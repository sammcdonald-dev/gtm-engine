import datetime as dt

import jwt
from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..config import settings
from ..models import SocialAccount, User, Workspace

try:
    from google_auth_oauthlib.flow import Flow
except ImportError:
    Flow = None

SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]


def _redirect_uri() -> str:
    return f"{settings.OAUTH_REDIRECT_BASE}/social/youtube/callback"


def _flow() -> "Flow":
    client_config = {
        "web": {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [_redirect_uri()],
        }
    }
    return Flow.from_client_config(client_config, scopes=SCOPES, redirect_uri=_redirect_uri())


def build_youtube_auth_url(workspace: Workspace) -> dict:
    if Flow is None:
        raise HTTPException(status_code=400, detail="Google OAuth libraries are not installed on this server.")
    if not settings.GOOGLE_CLIENT_ID or not settings.OAUTH_REDIRECT_BASE:
        raise HTTPException(status_code=400, detail="GOOGLE_CLIENT_ID / OAUTH_REDIRECT_BASE are not configured.")

    state = jwt.encode({"workspace_id": workspace.id}, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    flow = _flow()
    auth_url, _ = flow.authorization_url(access_type="offline", prompt="consent", state=state)
    return {"auth_url": auth_url}


def handle_youtube_callback(db: Session, code: str, state: str, user: User) -> SocialAccount:
    if Flow is None:
        raise HTTPException(status_code=400, detail="Google OAuth libraries are not installed on this server.")
    try:
        payload = jwt.decode(state, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        workspace_id = int(payload["workspace_id"])
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid or expired OAuth state")

    flow = _flow()
    flow.fetch_token(code=code)
    creds = flow.credentials

    account = (
        db.query(SocialAccount)
        .filter(SocialAccount.workspace_id == workspace_id, SocialAccount.platform == "youtube")
        .first()
    )
    if account is None:
        account = SocialAccount(workspace_id=workspace_id, user_id=user.id, platform="youtube")
        db.add(account)
    account.oauth_token = creds.token
    account.refresh_token = creds.refresh_token or account.refresh_token
    account.token_expires_at = creds.expiry
    account.status = "connected"
    db.commit()
    db.refresh(account)
    return account


def list_social_accounts(db: Session, workspace: Workspace) -> list[SocialAccount]:
    return (
        db.query(SocialAccount)
        .filter(SocialAccount.workspace_id == workspace.id, SocialAccount.status == "connected")
        .all()
    )


def disconnect_social_account(db: Session, workspace: Workspace, account_id: int) -> None:
    account = db.get(SocialAccount, account_id)
    if account is None or account.workspace_id != workspace.id:
        raise HTTPException(status_code=404, detail="Social account not found")
    db.delete(account)
    db.commit()
