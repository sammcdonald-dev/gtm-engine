import datetime as dt

from sqlalchemy.orm import Session

from ..models import Campaign, Contact, ContentItem, OutreachMessage, Organization, Workspace
from ..schemas import ContentOut
from ..services.branding_service import merge_branding


def generate_report(db: Session, workspace: Workspace, month: str | None = None) -> dict:
    """Aggregate report for a workspace. If `month` (YYYY-MM) is given, content/outreach
    are filtered to that month; otherwise defaults to the current month. This is the ONE
    aggregate function reused by the agency JSON report, the portal report, and report.html."""
    if month:
        year, mon = int(month[:4]), int(month[5:7])
    else:
        now = dt.datetime.utcnow()
        year, mon = now.year, now.month
        month = f"{year:04d}-{mon:02d}"
    period_start = dt.datetime(year, mon, 1)
    period_end = dt.datetime(year + 1, 1, 1) if mon == 12 else dt.datetime(year, mon + 1, 1)

    content_items = (
        db.query(ContentItem)
        .filter(
            ContentItem.workspace_id == workspace.id,
            ContentItem.created_at >= period_start,
            ContentItem.created_at < period_end,
        )
        .order_by(ContentItem.created_at.desc())
        .all()
    )
    shipped = sum(1 for c in content_items if c.status == "published")
    approved = sum(1 for c in content_items if c.status in ("scheduled", "approved", "published"))
    rejected = sum(1 for c in content_items if c.status == "rejected")

    campaign_ids = [c.id for c in db.query(Campaign.id).filter(Campaign.workspace_id == workspace.id)]
    messages = []
    if campaign_ids:
        messages = (
            db.query(OutreachMessage)
            .filter(
                OutreachMessage.campaign_id.in_(campaign_ids),
                OutreachMessage.sent_at >= period_start,
                OutreachMessage.sent_at < period_end,
            )
            .all()
        )
    sent = sum(1 for m in messages if m.direction == "outbound" and m.status in ("sent", "simulated"))
    replies = [m for m in messages if m.direction == "inbound"]
    interested = 0
    if campaign_ids:
        interested = (
            db.query(Contact)
            .filter(Contact.campaign_id.in_(campaign_ids), Contact.status == "interested")
            .count()
        )

    # Shape matches frontend `WorkspaceReport` (lib/types.ts) exactly — this
    # is the one function reused by the agency JSON report, the portal
    # report, and report.html, so all three surfaces stay in lockstep with
    # the frontend's ReportView component.
    return {
        "workspace_id": workspace.id,
        "month": month,
        "content": {
            "shipped": shipped,
            "approved": approved,
            "rejected": rejected,
            "items": [ContentOut.model_validate(c).model_dump(mode="json") for c in content_items],
        },
        "outreach": {
            "sent": sent,
            "replies": len(replies),
            "interested": interested,
            "classified_replies": [
                {
                    "id": m.id,
                    "campaign_id": m.campaign_id,
                    "contact_id": m.contact_id,
                    "direction": m.direction,
                    "subject": m.subject,
                    "body": m.body,
                    "status": m.status,
                    "classification": m.classification,
                    "sent_at": m.sent_at.isoformat() if m.sent_at else None,
                }
                for m in replies
            ],
        },
        "published_urls": [c.platform_url for c in content_items if c.status == "published" and c.platform_url],
    }


def render_report_html(db: Session, org: Organization, workspace: Workspace, month: str | None = None) -> str:
    report = generate_report(db, workspace, month)
    branding = merge_branding(org, workspace)
    accent = branding["accent_color"]
    app_name = branding["app_name"]
    logo_html = f'<img src="{branding["logo_url"]}" alt="{app_name}" class="logo">' if branding.get("logo_url") else ""

    def _url_cell(url: str | None) -> str:
        return f'<a href="{url}">link</a>' if url else "-"

    content_rows = "".join(
        f"<tr><td>{c['title']}</td><td>{c['status']}</td><td>{c['platform'] or '-'}</td>"
        f"<td>{_url_cell(c['platform_url'])}</td></tr>"
        for c in report["content"]["items"]
    )

    return f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>{app_name} Report — {report['month']}</title>
<style>
  body {{ font-family: -apple-system, Helvetica, Arial, sans-serif; margin: 0; padding: 32px; color: #1a1a1a; }}
  .header {{ display: flex; align-items: center; gap: 12px; border-bottom: 3px solid {accent}; padding-bottom: 16px; margin-bottom: 24px; }}
  .logo {{ height: 40px; }}
  h1 {{ color: {accent}; margin: 0; font-size: 22px; }}
  h2 {{ font-size: 16px; margin-top: 32px; border-bottom: 1px solid #eee; padding-bottom: 6px; }}
  .stats {{ display: flex; gap: 16px; flex-wrap: wrap; }}
  .stat {{ background: #f7f7f9; border-radius: 8px; padding: 12px 20px; min-width: 120px; }}
  .stat .num {{ font-size: 24px; font-weight: 700; color: {accent}; }}
  .stat .label {{ font-size: 12px; color: #666; text-transform: uppercase; }}
  table {{ width: 100%; border-collapse: collapse; margin-top: 8px; }}
  th, td {{ text-align: left; padding: 8px; border-bottom: 1px solid #eee; font-size: 13px; }}
  footer {{ margin-top: 40px; font-size: 11px; color: #999; }}
</style>
</head>
<body>
  <div class="header">
    {logo_html}
    <h1>{app_name} — Monthly Report ({report['month']})</h1>
  </div>
  <p><strong>Workspace:</strong> {workspace.name}</p>

  <h2>Content</h2>
  <div class="stats">
    <div class="stat"><div class="num">{report['content']['shipped']}</div><div class="label">Shipped</div></div>
    <div class="stat"><div class="num">{report['content']['approved']}</div><div class="label">Approved</div></div>
    <div class="stat"><div class="num">{report['content']['rejected']}</div><div class="label">Rejected</div></div>
  </div>
  <table>
    <tr><th>Title</th><th>Status</th><th>Platform</th><th>URL</th></tr>
    {content_rows or '<tr><td colspan="4">No content this period.</td></tr>'}
  </table>

  <h2>Outreach</h2>
  <div class="stats">
    <div class="stat"><div class="num">{report['outreach']['sent']}</div><div class="label">Sent</div></div>
    <div class="stat"><div class="num">{report['outreach']['replies']}</div><div class="label">Replies</div></div>
    <div class="stat"><div class="num">{report['outreach']['interested']}</div><div class="label">Interested</div></div>
  </div>

  <footer>Generated by {app_name}.</footer>
</body>
</html>"""
