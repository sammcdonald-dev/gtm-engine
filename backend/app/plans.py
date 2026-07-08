from fastapi import HTTPException

PLANS = {
    "free": {"max_workspaces": 1, "generations_per_month": 10, "client_portal": False, "white_label": False},
    "starter": {"max_workspaces": 3, "generations_per_month": 100, "client_portal": True, "white_label": False},
    "agency": {"max_workspaces": 25, "generations_per_month": 1000, "client_portal": True, "white_label": True},
}


def effective_plan_key(org, owner_verified: bool) -> str:
    """Unverified orgs are capped at free-plan behaviors regardless of their
    billing plan — self-serve hardening against unverified strangers running
    up usage. Verification doesn't change org.plan itself (billing state is
    untouched), just what enforce_limit checks against."""
    return org.plan if owner_verified else "free"


def enforce_limit(org, limit_key: str, current_usage: int, owner_verified: bool = True) -> None:
    """Raise 402 if adding one more unit of `limit_key` would exceed the org's
    (possibly verification-downgraded) plan."""
    plan_key = effective_plan_key(org, owner_verified)
    limit = PLANS[plan_key][limit_key]
    if current_usage >= limit:
        reason = "Verify your email and upgrade" if plan_key != org.plan else "Upgrade"
        raise HTTPException(
            status_code=402,
            detail=f"Plan '{plan_key}' allows up to {limit} {limit_key.replace('_', ' ')}. {reason} to continue.",
        )
