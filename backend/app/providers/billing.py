import logging

from ..config import settings

try:
    import stripe
except ImportError:
    stripe = None

logger = logging.getLogger(__name__)


class MockBilling:
    name = "mock"

    def checkout(self, org, plan: str) -> dict:
        logger.info("MockBilling: simulating checkout, upgrading org %s to plan '%s'", org.id, plan)
        org.plan = plan
        return {"url": f"/settings?upgraded={plan}"}

    def handle_webhook(self, payload: bytes, signature: str | None, db) -> dict:
        return {"status": "ignored", "reason": "mock billing has no webhook events"}


class StripeBilling:
    name = "stripe"

    def __init__(self, api_key: str):
        stripe.api_key = api_key

    def checkout(self, org, plan: str) -> dict:
        price_id = settings.STRIPE_PRICE_IDS.get(plan)
        if not price_id:
            raise ValueError(f"No Stripe price configured for plan '{plan}'")
        session = stripe.checkout.Session.create(
            mode="subscription",
            line_items=[{"price": price_id, "quantity": 1}],
            customer=org.stripe_customer_id,
            success_url=f"{settings.FRONTEND_URL}/settings?upgraded={plan}",
            cancel_url=f"{settings.FRONTEND_URL}/settings",
            metadata={"org_id": org.id, "plan": plan},
        )
        return {"url": session.url}

    def handle_webhook(self, payload: bytes, signature: str | None, db) -> dict:
        from ..models import Organization

        event = stripe.Webhook.construct_event(payload, signature, settings.STRIPE_WEBHOOK_SECRET)
        obj = event["data"]["object"]

        if event["type"] in ("customer.subscription.created", "customer.subscription.updated"):
            org_id = obj.get("metadata", {}).get("org_id")
            plan = obj.get("metadata", {}).get("plan")
            if org_id and plan:
                org = db.get(Organization, int(org_id))
                if org:
                    org.plan = plan
                    db.commit()
        return {"status": "ok", "type": event["type"]}


def get_billing_provider():
    if settings.STRIPE_SECRET_KEY and stripe is not None:
        return StripeBilling(settings.STRIPE_SECRET_KEY)
    return MockBilling()


billing_provider = get_billing_provider()
