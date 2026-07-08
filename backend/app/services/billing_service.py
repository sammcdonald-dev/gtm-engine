from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import Organization
from ..plans import PLANS
from ..providers.billing import billing_provider


def checkout(db: Session, org: Organization, plan: str) -> dict:
    if plan not in PLANS:
        raise HTTPException(status_code=400, detail=f"Unknown plan '{plan}'")
    result = billing_provider.checkout(org, plan)
    db.commit()
    return result


def webhook(db: Session, payload: bytes, signature: str | None) -> dict:
    return billing_provider.handle_webhook(payload, signature, db)
