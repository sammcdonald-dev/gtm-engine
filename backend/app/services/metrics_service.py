import datetime as dt

from sqlalchemy.orm import Session

from ..models import Campaign, ContentItem, Organization, OutreachMessage, Workspace
from ..schemas import OrgMetricsOut, WorkspaceMetricsSeriesOut, WorkspaceMetricsWeekOut

APPROVED_STATUSES = ("scheduled", "approved", "published")


def _week_bounds(weeks: int) -> list[tuple[dt.datetime, dt.datetime]]:
    """Last `weeks` full weeks (Mon-Sun UTC), oldest first."""
    today = dt.datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    this_monday = today - dt.timedelta(days=today.weekday())
    bounds = []
    for i in range(weeks, 0, -1):
        start = this_monday - dt.timedelta(weeks=i - 1)
        end = start + dt.timedelta(weeks=1)
        bounds.append((start, end))
    return bounds


def _workspace_series(db: Session, workspace: Workspace, weeks: int) -> WorkspaceMetricsSeriesOut:
    bounds = _week_bounds(weeks)
    content_items = db.query(ContentItem).filter(ContentItem.workspace_id == workspace.id).all()
    campaign_ids = [c.id for c in db.query(Campaign.id).filter(Campaign.workspace_id == workspace.id)]
    messages = []
    if campaign_ids:
        messages = db.query(OutreachMessage).filter(OutreachMessage.campaign_id.in_(campaign_ids)).all()

    week_points = []
    for start, end in bounds:
        published = [c for c in content_items if c.status == "published" and c.published_at and start <= c.published_at < end]
        created_in_week = [c for c in content_items if start <= c.created_at < end]
        approved_in_week = [c for c in created_in_week if c.status in APPROVED_STATUSES or c.status == "published"]

        costs = [c.gen_cost_estimate for c in published if c.gen_cost_estimate is not None]
        cost_per_published = round(sum(costs) / len(costs), 4) if costs else None

        sent = sum(1 for m in messages if m.direction == "outbound" and m.status in ("sent", "simulated") and m.sent_at and start <= m.sent_at < end)
        replies = sum(1 for m in messages if m.direction == "inbound" and m.sent_at and start <= m.sent_at < end)
        # Contact has no created_at column, so "interested this week" is approximated
        # via inbound messages classified interested within the window.
        interested = sum(
            1 for m in messages
            if m.direction == "inbound" and m.classification == "interested" and m.sent_at and start <= m.sent_at < end
        )

        approval_rate = round(len(approved_in_week) / len(created_in_week), 4) if created_in_week else None

        week_points.append(WorkspaceMetricsWeekOut(
            week_start=start.date().isoformat(),
            content_published=len(published),
            cost_per_published=cost_per_published,
            outreach_sent=sent,
            outreach_replies=replies,
            outreach_interested=interested,
            approval_rate=approval_rate,
        ))

    wow = _wow_deltas(week_points)
    return WorkspaceMetricsSeriesOut(
        workspace_id=workspace.id, workspace_name=workspace.name, weeks=week_points, wow=wow,
    )


def _wow_deltas(week_points: list[WorkspaceMetricsWeekOut]) -> dict:
    if len(week_points) < 2:
        return {}
    last, prev = week_points[-1], week_points[-2]

    def delta(field):
        a, b = getattr(prev, field), getattr(last, field)
        if a is None or b is None:
            return None
        return round(b - a, 4)

    return {
        "content_published": delta("content_published"),
        "outreach_sent": delta("outreach_sent"),
        "outreach_replies": delta("outreach_replies"),
        "outreach_interested": delta("outreach_interested"),
        "approval_rate": delta("approval_rate"),
    }


def get_org_metrics(db: Session, org: Organization, weeks: int) -> OrgMetricsOut:
    workspaces = db.query(Workspace).filter(Workspace.org_id == org.id).order_by(Workspace.created_at).all()
    series = [_workspace_series(db, ws, weeks) for ws in workspaces]

    org_totals = {
        "content_published": sum(sum(w.content_published for w in s.weeks) for s in series),
        "outreach_sent": sum(sum(w.outreach_sent for w in s.weeks) for s in series),
        "outreach_replies": sum(sum(w.outreach_replies for w in s.weeks) for s in series),
        "outreach_interested": sum(sum(w.outreach_interested for w in s.weeks) for s in series),
    }
    return OrgMetricsOut(weeks=weeks, workspaces=series, org_totals=org_totals)
