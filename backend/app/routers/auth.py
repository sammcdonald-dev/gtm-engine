from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..limiter import limiter
from ..models import User
from ..schemas import ForgotPasswordIn, LoginIn, RegisterIn, ResetPasswordIn, TokenOut, UserOut
from ..services import auth_service

router = APIRouter(tags=["auth"])


@router.post("/auth/register", response_model=TokenOut)
@limiter.limit("5/minute")
def register(request: Request, payload: RegisterIn, db: Session = Depends(get_db)):
    try:
        return auth_service.register_user(db, payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/auth/login", response_model=TokenOut)
@limiter.limit("5/minute")
def login(request: Request, payload: LoginIn, db: Session = Depends(get_db)):
    result = auth_service.login_user(db, payload.email, payload.password)
    if result is None:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return result


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


@router.get("/auth/verify-email", response_model=UserOut)
def verify_email(token: str, db: Session = Depends(get_db)):
    return auth_service.verify_email(db, token)


@router.post("/auth/forgot-password")
@limiter.limit("5/minute")
def forgot_password(request: Request, payload: ForgotPasswordIn, db: Session = Depends(get_db)):
    auth_service.request_password_reset(db, payload.email)
    return {"sent": True}


@router.post("/auth/reset-password")
@limiter.limit("5/minute")
def reset_password(request: Request, payload: ResetPasswordIn, db: Session = Depends(get_db)):
    auth_service.reset_password(db, payload.token, payload.password)
    return {"reset": True}
