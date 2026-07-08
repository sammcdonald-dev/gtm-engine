import datetime as dt

from sqlalchemy.orm import Session

from ..models import Organization, OutreachMessage, SuppressionEntry, Workspace

try:
    import dns.resolver
except ImportError:
    dns = None

BOUNCE_MARKERS = (
    "mailer-daemon",
    "mail delivery subsystem",
    "delivery status notification",
    "undeliverable",
    "failure notice",
    "delivery failure",
)

RAMP_SCHEDULE = [
    (3, 20),   # days 1-3
    (7, 50),   # days 4-7
    (14, 100),  # days 8-14 (week 2)
]
RAMP_DEFAULT = 200
UNVERIFIED_DOMAIN_CAP = 10


def is_suppressed(db: Session, org_id: int, email: str) -> bool:
    return (
        db.query(SuppressionEntry)
        .filter(SuppressionEntry.org_id == org_id, SuppressionEntry.email == email)
        .first()
        is not None
    )


def suppress(db: Session, org_id: int, email: str, reason: str) -> None:
    """Idempotent add."""
    existing = (
        db.query(SuppressionEntry)
        .filter(SuppressionEntry.org_id == org_id, SuppressionEntry.email == email)
        .first()
    )
    if existing is not None:
        return
    db.add(SuppressionEntry(org_id=org_id, email=email, reason=reason))
    db.commit()


def count_sent_today(db: Session, workspace: Workspace) -> int:
    from ..models import Campaign

    today_start = dt.datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    campaign_ids = [c.id for c in db.query(Campaign.id).filter(Campaign.workspace_id == workspace.id)]
    if not campaign_ids:
        return 0
    return (
        db.query(OutreachMessage)
        .filter(
            OutreachMessage.campaign_id.in_(campaign_ids),
            OutreachMessage.direction == "outbound",
            OutreachMessage.status.in_(("sent", "simulated")),
            OutreachMessage.sent_at >= today_start,
        )
        .count()
    )


def _days_since_first_send(db: Session, workspace: Workspace) -> int:
    from ..models import Campaign

    campaign_ids = [c.id for c in db.query(Campaign.id).filter(Campaign.workspace_id == workspace.id)]
    if not campaign_ids:
        return 0
    first = (
        db.query(OutreachMessage)
        .filter(OutreachMessage.campaign_id.in_(campaign_ids), OutreachMessage.direction == "outbound")
        .order_by(OutreachMessage.sent_at.asc())
        .first()
    )
    if first is None or first.sent_at is None:
        return 0
    return max((dt.datetime.utcnow() - first.sent_at).days, 0)


def _ramp_cap(days_since_first_send: int) -> int:
    for max_days, cap in RAMP_SCHEDULE:
        if days_since_first_send + 1 <= max_days:
            return cap
    return RAMP_DEFAULT


def daily_send_cap(db: Session, org: Organization, workspace: Workspace) -> int:
    """min(plan cap if present, ramp-by-days-since-first-send). Unverified sending
    domain caps at 10/day regardless, overriding the ramp schedule."""
    domain_verification = (workspace.settings or {}).get("domain_verification") or {}
    if not domain_verification.get("verified"):
        return UNVERIFIED_DOMAIN_CAP

    days = _days_since_first_send(db, workspace)
    cap = _ramp_cap(days)

    from ..plans import PLANS

    plan_cap = PLANS.get(org.plan, {}).get("daily_send_cap")
    if plan_cap is not None:
        cap = min(cap, plan_cap)
    return cap


def detect_bounce(reply: dict) -> bool:
    subject = (reply.get("subject") or "").lower()
    from_addr = (reply.get("from") or "").lower()
    haystack = f"{subject} {from_addr}"
    return any(marker in haystack for marker in BOUNCE_MARKERS)


def verify_domain(db: Session, workspace: Workspace) -> dict:
    domain = (workspace.settings or {}).get("sending_domain")
    if not domain:
        from fastapi import HTTPException

        raise HTTPException(status_code=400, detail="workspace.settings.sending_domain is not set")

    spf = _check_spf(domain)
    dmarc = _check_dmarc(domain)
    result = {
        "spf_found": spf,
        "dmarc_found": dmarc,
        "verified": spf and dmarc,
        "checked_at": dt.datetime.utcnow().isoformat(),
    }
    settings_dict = dict(workspace.settings or {})
    settings_dict["domain_verification"] = result
    workspace.settings = settings_dict
    db.commit()
    return result


def _check_spf(domain: str) -> bool:
    if dns is None:
        return False
    try:
        answers = dns.resolver.resolve(domain, "TXT")
        for rdata in answers:
            txt = b"".join(rdata.strings).decode("utf-8", errors="ignore") if hasattr(rdata, "strings") else str(rdata)
            if txt.strip('"').lower().startswith("v=spf1"):
                return True
        return False
    except Exception:
        return False


def _check_dmarc(domain: str) -> bool:
    if dns is None:
        return False
    try:
        answers = dns.resolver.resolve(f"_dmarc.{domain}", "TXT")
        for rdata in answers:
            txt = b"".join(rdata.strings).decode("utf-8", errors="ignore") if hasattr(rdata, "strings") else str(rdata)
            if txt.strip('"').lower().startswith("v=dmarc1"):
                return True
        return False
    except Exception:
        return False
