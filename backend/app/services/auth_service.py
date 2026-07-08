import logging

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..auth import (
    create_access_token,
    create_password_reset_token,
    create_verify_email_token,
    decode_password_reset_token,
    decode_verify_email_token,
    hash_password,
    verify_password,
)
from ..config import settings
from ..models import Membership, Organization, User, Workspace
from ..providers.email import email_provider
from ..schemas import RegisterIn, TokenOut, UserOut, OrganizationOut, WorkspaceOut
from ..services import lead_service

logger = logging.getLogger(__name__)


def register_user(db: Session, payload: RegisterIn) -> TokenOut:
    if db.query(User).filter(User.email == payload.email).first():
        raise ValueError("Email already registered")

    user = User(email=payload.email, password_hash=hash_password(payload.password), name=payload.name)
    db.add(user)
    db.flush()

    org_name = f"{payload.name or payload.email}'s Org"
    org = Organization(name=org_name, owner_id=user.id, plan="free")
    db.add(org)
    db.flush()

    db.add(Membership(user_id=user.id, org_id=org.id, role="owner"))

    workspace = Workspace(org_id=org.id, name="My First Product", kind="product")
    db.add(workspace)
    db.commit()
    db.refresh(user)
    db.refresh(org)
    db.refresh(workspace)

    send_verify_email(user)
    # If a public gtm-audit was run with this email before registering, attach
    # it and seed the first workspace with the plan (see lead_service).
    lead_service.attach_lead_to_org(db, user.email, org, workspace)
    db.refresh(workspace)

    return _build_token_out(user, org, [workspace])


def login_user(db: Session, email: str, password: str) -> TokenOut | None:
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(password, user.password_hash):
        return None

    # A user can be left without a membership after DELETE /orgs/me (the org
    # delete cascades memberships but the User row itself outlives its org)
    # -- treat that the same as invalid credentials rather than 500ing.
    membership = db.query(Membership).filter(Membership.user_id == user.id).first()
    if membership is None:
        return None
    org = db.get(Organization, membership.org_id)
    if org is None:
        return None
    workspaces = db.query(Workspace).filter(Workspace.org_id == org.id).order_by(Workspace.created_at).all()

    return _build_token_out(user, org, workspaces)


def _build_token_out(user: User, org: Organization, workspaces: list[Workspace]) -> TokenOut:
    return TokenOut(
        token=create_access_token(user.id),
        user=UserOut.model_validate(user),
        org=OrganizationOut.model_validate(org),
        workspaces=[WorkspaceOut.model_validate(w) for w in workspaces],
    )


def send_verify_email(user: User) -> None:
    token = create_verify_email_token(user.id)
    link = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    # MockEmail logs the send; real SMTP sends it for real. Either way this is
    # the one place register triggers the verify link.
    email_provider.send(user.email, "Verify your email", f"Click to verify your account: {link}")
    logger.info("Verify-email link for %s: %s", user.email, link)


def verify_email(db: Session, token: str) -> User:
    user_id = decode_verify_email_token(token)
    if user_id is None:
        raise HTTPException(status_code=400, detail="Invalid or expired verification link")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.verified_at is None:
        import datetime as dt

        user.verified_at = dt.datetime.utcnow()
        db.commit()
        db.refresh(user)
    return user


def request_password_reset(db: Session, email: str) -> None:
    user = db.query(User).filter(User.email == email).first()
    if user is None:
        return  # do not leak whether the email exists
    token = create_password_reset_token(user.id)
    link = f"{settings.FRONTEND_URL}/reset-password?token={token}"
    email_provider.send(user.email, "Reset your password", f"Click to reset your password: {link}")
    logger.info("Password-reset link for %s: %s", user.email, link)


def reset_password(db: Session, token: str, new_password: str) -> None:
    user_id = decode_password_reset_token(token)
    if user_id is None:
        raise HTTPException(status_code=400, detail="Invalid or expired reset link")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    user.password_hash = hash_password(new_password)
    db.commit()
