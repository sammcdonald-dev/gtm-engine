import datetime as dt

import jwt
from passlib.context import CryptContext

from .config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


def create_access_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": dt.datetime.utcnow() + dt.timedelta(minutes=settings.JWT_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> int | None:
    """Decodes an app-user token. Rejects portal-scoped tokens."""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        if payload.get("scope") == "portal":
            return None
        return int(payload["sub"])
    except jwt.PyJWTError:
        return None


def create_portal_token(client_access_id: int, workspace_id: int) -> str:
    payload = {
        "sub": str(client_access_id),
        "workspace_id": workspace_id,
        "scope": "portal",
        "exp": dt.datetime.utcnow() + dt.timedelta(minutes=settings.PORTAL_JWT_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def decode_portal_token(token: str) -> dict | None:
    """Decodes a portal-scoped token. Rejects app-user tokens (scope != 'portal')."""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        if payload.get("scope") != "portal":
            return None
        return {"client_access_id": int(payload["sub"]), "workspace_id": payload["workspace_id"]}
    except jwt.PyJWTError:
        return None


def _create_scoped_token(scope: str, sub: int, minutes: int, **extra) -> str:
    payload = {"sub": str(sub), "scope": scope, "exp": dt.datetime.utcnow() + dt.timedelta(minutes=minutes), **extra}
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def _decode_scoped_token(token: str, scope: str) -> dict | None:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        if payload.get("scope") != scope:
            return None
        return payload
    except jwt.PyJWTError:
        return None


def create_verify_email_token(user_id: int) -> str:
    return _create_scoped_token("verify_email", user_id, minutes=60 * 24 * 7)


def decode_verify_email_token(token: str) -> int | None:
    payload = _decode_scoped_token(token, "verify_email")
    return int(payload["sub"]) if payload else None


def create_password_reset_token(user_id: int) -> str:
    return _create_scoped_token("password_reset", user_id, minutes=60)


def decode_password_reset_token(token: str) -> int | None:
    payload = _decode_scoped_token(token, "password_reset")
    return int(payload["sub"]) if payload else None
