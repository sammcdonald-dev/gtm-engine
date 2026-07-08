from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .auth import decode_access_token
from .db import get_db
from .models import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    token: str | None = None,
) -> User:
    """Standard `Authorization: Bearer` auth, with a `?token=` query-param
    fallback for the handful of endpoints the frontend links to as plain
    browser navigations (<a href>, <img src>, <video src>) rather than
    fetch() calls — those can't attach a header. Only used when no
    Authorization header is present; header still wins if both are sent."""
    raw_token = creds.credentials if creds is not None else token
    if raw_token is None:
        raise HTTPException(status_code=401, detail="Not authenticated")
    user_id = decode_access_token(raw_token)
    if user_id is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user
