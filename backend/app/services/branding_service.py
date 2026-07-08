from ..models import Organization, Workspace

PLATFORM_DEFAULTS = {
    "app_name": "GTM Engine",
    "logo_url": None,
    "accent_color": "#4F46E5",
    "from_name": "GTM Engine",
    "from_email": "noreply@gtmengine.app",
}


def merge_branding(org: Organization, workspace: Workspace | None = None) -> dict:
    """workspace.branding overrides org.branding overrides platform defaults.
    The only place branding merge logic lives — reused by orgs PATCH, public branding,
    portal /portal/me, outbound email resolution, and the branded report."""
    merged = dict(PLATFORM_DEFAULTS)
    merged.update({k: v for k, v in (org.branding or {}).items() if v not in (None, "")})
    if workspace is not None:
        merged.update({k: v for k, v in (workspace.branding or {}).items() if v not in (None, "")})
    return merged


def find_workspace_by_subdomain(db, subdomain: str) -> Workspace | None:
    workspaces = db.query(Workspace).all()
    for ws in workspaces:
        if (ws.branding or {}).get("subdomain") == subdomain:
            return ws
    return None
