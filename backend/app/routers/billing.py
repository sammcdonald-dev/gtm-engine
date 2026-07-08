from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from ..db import get_db
from ..schemas import CheckoutIn
from ..services import billing_service
from ..tenancy import CurrentOrg

router = APIRouter(prefix="/billing", tags=["billing"])


@router.post("/checkout")
def checkout(payload: CheckoutIn, org: CurrentOrg, db: Session = Depends(get_db)):
    return billing_service.checkout(db, org, payload.plan)


@router.post("/webhook")
async def webhook(request: Request, db: Session = Depends(get_db)):
    payload = await request.body()
    signature = request.headers.get("stripe-signature")
    return billing_service.webhook(db, payload, signature)
