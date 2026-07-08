from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from ..db import get_db
from ..limiter import limiter
from ..models import Organization
from ..schemas import GTMAuditIn, GTMAuditOut
from ..services import branding_service, deliverability_service, lead_service

router = APIRouter(prefix="/public", tags=["public"])


@router.get("/branding")
def get_public_branding(subdomain: str, db: Session = Depends(get_db)):
    workspace = branding_service.find_workspace_by_subdomain(db, subdomain)
    if workspace is None:
        return branding_service.merge_branding(Organization(branding={}))
    org = db.get(Organization, workspace.org_id)
    return branding_service.merge_branding(org, workspace)


@router.get("/unsubscribe/{token}")
def unsubscribe(token: str, db: Session = Depends(get_db)):
    import jwt

    from ..config import settings

    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        org_id, email = payload["org_id"], payload["email"]
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid unsubscribe link")
    deliverability_service.suppress(db, org_id, email, "unsubscribed")
    return {"unsubscribed": True, "email": email}


@router.post("/gtm-audit", response_model=GTMAuditOut)
@limiter.limit("3/day")
def create_gtm_audit(request: Request, payload: GTMAuditIn, db: Session = Depends(get_db)):
    return lead_service.create_audit(db, payload)


@router.get("/gtm-audit/{token}", response_class=HTMLResponse)
def get_gtm_audit(token: str, db: Session = Depends(get_db)):
    lead = lead_service.get_audit_by_token(db, token)
    return lead_service.render_audit_html(lead)
