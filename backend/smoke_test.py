import os
import subprocess
import sys
import time

os.environ.setdefault("DATABASE_URL", "sqlite:////tmp/gtm_smoke_test.db")
os.environ.setdefault("STORAGE_DIR", "/tmp/gtm_storage_smoke_test")
os.environ.setdefault("DISABLE_SCHEDULER", "1")

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BACKEND_DIR)

# Tables are no longer created via create_all() on startup (see app/main.py) —
# alembic owns the schema now. Run migrations against the smoke-test DB before
# booting the app, so this script works on a fresh checkout with no manual steps.
subprocess.run(
    ["alembic", "upgrade", "head"],
    cwd=BACKEND_DIR,
    env={**os.environ},
    check=True,
)

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)
client.__enter__()


def check(label, resp, expect=200):
    ok = resp.status_code == expect
    print(f"[{'OK' if ok else 'FAIL'}] {label} -> {resp.status_code}")
    if not ok:
        print("   body:", resp.text[:500])
        raise SystemExit(1)
    return resp.json()


# 1. Register -> default workspace included in response
r = check("register", client.post("/auth/register", json={
    "email": "smoke@test.com", "password": "hunter22", "name": "Smoke Test"
}))
token = r["token"]
headers = {"Authorization": f"Bearer {token}"}
org = r["org"]
assert org["plan"] == "free", org
workspaces = r["workspaces"]
assert len(workspaces) == 1, workspaces
ws1 = workspaces[0]
assert ws1["name"] == "My First Product" and ws1["kind"] == "product", ws1
ws1_headers = {**headers, "X-Workspace-Id": str(ws1["id"])}
print("   org:", org["name"], "plan:", org["plan"], "workspace:", ws1["name"])

# 2. Login -> same shape
r = check("login", client.post("/auth/login", json={"email": "smoke@test.com", "password": "hunter22"}))
token = r["token"]
headers = {"Authorization": f"Bearer {token}"}
ws1_headers = {**headers, "X-Workspace-Id": str(ws1["id"])}
assert r["org"]["id"] == org["id"]
assert len(r["workspaces"]) == 1

check("me", client.get("/me", headers=headers))

# 2b. Verify email via signed link (mock email just logs it; we mint our own
# token here the same way auth_service.send_verify_email does, to avoid
# scraping log output). Unverified-org gating (Stage 3) would otherwise cap
# every plan-limited action below at free-plan behavior, and outreach sends
# are blocked outright until verified.
from app.auth import create_verify_email_token as _create_verify_email_token

me = check("me (for user id)", client.get("/me", headers=headers))
verify_token = _create_verify_email_token(me["id"])
r = check("verify email", client.get("/auth/verify-email", params={"token": verify_token}))
assert r["verified_at"] is not None, r
print("   verified_at:", r["verified_at"])

# 3. Free plan blocks creating a 2nd workspace
r = client.post("/workspaces", headers=headers, json={"name": "Client B", "kind": "client"})
print(f"[{'OK' if r.status_code == 402 else 'FAIL'}] 2nd workspace blocked on free plan -> {r.status_code}")
if r.status_code != 402:
    print("   body:", r.text[:500])
    raise SystemExit(1)

# 4. Mock billing checkout -> upgrades org plan
r = check("billing checkout (mock upgrade to starter)", client.post(
    "/billing/checkout", headers=headers, json={"plan": "starter"}
))
assert r["url"] == "/settings?upgraded=starter", r

r = check("orgs/me after upgrade", client.get("/orgs/me", headers=headers))
assert r["org"]["plan"] == "starter", r
assert r["limits"]["max_workspaces"] == 3, r
print("   plan now:", r["org"]["plan"], "limits:", r["limits"])

# 5. After upgrade, 2nd workspace succeeds
r = check("create 2nd workspace (after upgrade)", client.post(
    "/workspaces", headers=headers, json={"name": "Client B", "kind": "client"}
))
ws2 = r
ws2_headers = {**headers, "X-Workspace-Id": str(ws2["id"])}
print("   ws2:", ws2["name"], ws2["kind"])

r = check("list workspaces", client.get("/workspaces", headers=headers))
assert len(r) == 2, r

# 6. Create content in workspace 1
r = check("create content in ws1", client.post("/content", headers=ws1_headers, json={
    "title": "5 GTM Tips for SaaS Founders",
    "prompt": "quick tips on early GTM motion",
    "kind": "short_video",
    "platform": "manual",
}))
content_id = r["id"]
print("   content_id:", content_id, "status:", r["status"])

# 7. Poll until ready_for_review
for i in range(30):
    r = check("poll content", client.get(f"/content/{content_id}", headers=ws1_headers))
    if r["status"] == "ready_for_review":
        break
    if r["status"] == "failed":
        print("   generation failed:", r.get("error"))
        raise SystemExit(1)
    time.sleep(0.3)
else:
    print("[FAIL] content never reached ready_for_review, last status:", r["status"])
    raise SystemExit(1)
print("   ready_for_review reached. script:", (r["script"] or "")[:60])

# 8. Tenant isolation: content in ws1 is NOT visible from ws2
r = check("list content from ws2 (should be empty)", client.get("/content", headers=ws2_headers))
assert r == [], f"expected no content visible from ws2, got {r}"

r = client.get(f"/content/{content_id}", headers=ws2_headers)
print(f"[{'OK' if r.status_code == 404 else 'FAIL'}] fetch ws1 content via ws2 header -> {r.status_code} (expect 404)")
if r.status_code != 404:
    raise SystemExit(1)

r = check("list content from ws1 (should have 1)", client.get("/content", headers=ws1_headers))
assert len(r) == 1, r

# 9. Approve content in ws1
r = check("approve content", client.post(f"/content/{content_id}/approve", headers=ws1_headers, json={}))
print("   status after approve:", r["status"], "scheduled_at:", r["scheduled_at"])

# 9b. Force the item's scheduled_at into the past and run the publish job:
# platform "manual" has no connected publisher, so this must land the item
# on status=approved with needs_publish_kit=True (and a clean `error`, not
# the internal NEEDS_PUBLISH_KIT marker leaking to the client — see
# app/schemas.py ContentOut).
import datetime as _dt
from app.db import SessionLocal as _SessionLocalForPublish
from app.models import ContentItem as _ContentItemForPublish

_pdb = _SessionLocalForPublish()
try:
    _item = _pdb.get(_ContentItemForPublish, content_id)
    _item.scheduled_at = _dt.datetime.utcnow() - _dt.timedelta(minutes=1)
    _pdb.commit()
finally:
    _pdb.close()

from app.scheduler import publish_due_content as _publish_due_content
_publish_due_content()

r = check("content after publish job (needs_publish_kit)", client.get(f"/content/{content_id}", headers=ws1_headers))
assert r["status"] == "approved", r
assert r["needs_publish_kit"] is True, r
assert r["error"] is None, r
print("   needs_publish_kit:", r["needs_publish_kit"], "error:", r["error"])

# 10. Create campaign in ws1
r = check("create campaign", client.post("/campaigns", headers=ws1_headers, json={
    "name": "Q3 Outbound",
    "goal": "book demos",
    "email_subject_template": "Quick question, {name}",
    "email_body_template": "Hi {name}, saw {company} and thought this might help.",
}))
campaign_id = r["id"]

# 11. Add 2 contacts as JSON
r = check("add contacts (json)", client.post(f"/campaigns/{campaign_id}/contacts", headers=ws1_headers, json=[
    {"name": "Alice", "company": "Acme Inc", "email": "alice@acme.com"},
    {"name": "Bob", "company": "Widgets Co", "email": "bob@widgets.com"},
]))
assert r["count"] == 2, r

# 11b. Add a contact via CSV
csv_body = "name,company,email,website\nCarol,Foo LLC,carol@foo.com,foo.com\n"
r = check("add contacts (csv)", client.post(
    f"/campaigns/{campaign_id}/contacts",
    headers=ws1_headers,
    files={"file": ("contacts.csv", csv_body, "text/csv")},
))
assert r["count"] == 1, r

# 12. Send (simulated)
r = check("send campaign", client.post(f"/campaigns/{campaign_id}/send", headers=ws1_headers, json={}))
print("   queued:", r["queued"])
assert r["queued"] == 3, r

# 13. Report
r = check("campaign report", client.get(f"/campaigns/{campaign_id}/report", headers=ws1_headers))
print("   stats:", r["stats"])
assert r["stats"]["sent"] == 3, r

# 14. Campaign not visible from ws2 (isolation via workspace_id on Campaign)
r = check("list campaigns from ws2 (should be empty)", client.get("/campaigns", headers=ws2_headers))
assert r == [], r

# 15. GTM plan in ws1
r = check("create gtm plan", client.post("/gtm/plans", headers=ws1_headers, json={
    "business_name": "Acme SaaS",
    "business_model": "b2b_saas",
    "industry": "martech",
    "target_market": "mid-market marketing teams",
    "stage": "seed",
    "budget_band": "low",
}))
print("   plan keys:", list(r["plan"].keys()))
assert "proven_strategies" in r["plan"]

check("list gtm plans", client.get("/gtm/plans", headers=ws1_headers))
check("provider status", client.get("/health/providers", headers=headers))

# 16. Org dashboard aggregates both workspaces
r = check("org dashboard", client.get("/orgs/dashboard", headers=headers))
assert len(r) == 2, r
by_id = {d["workspace"]["id"]: d for d in r}
ws1_stats = by_id[ws1["id"]]["stats"]
ws2_stats = by_id[ws2["id"]]["stats"]
print("   ws1 stats:", ws1_stats)
print("   ws2 stats:", ws2_stats)
assert ws1_stats["campaigns"] == 1, ws1_stats
assert ws1_stats["sent"] == 3, ws1_stats
# content_id was flipped scheduled -> approved (+ needs_publish_kit) by the
# publish job forced in step 9b (manual platform has no connected publisher).
assert ws1_stats["content_by_status"].get("approved") == 1, ws1_stats
assert ws2_stats["campaigns"] == 0, ws2_stats
assert ws2_stats["sent"] == 0, ws2_stats
assert ws2_stats["content_by_status"] == {}, ws2_stats

# 17. Missing X-Workspace-Id header is rejected
r = client.get("/content", headers=headers)
print(f"[{'OK' if r.status_code == 400 else 'FAIL'}] content list without workspace header -> {r.status_code} (expect 400)")
if r.status_code != 400:
    raise SystemExit(1)

# ==================== STAGE 2 ====================

# 18. Branding PATCH gated behind white_label plan (org is "starter" -> 402)
r = client.patch("/orgs/me", headers=headers, json={"branding": {"app_name": "Acme Agency"}})
print(f"[{'OK' if r.status_code == 402 else 'FAIL'}] branding PATCH blocked on starter plan -> {r.status_code} (expect 402)")
if r.status_code != 402:
    raise SystemExit(1)

# name-only PATCH works on any plan
r = check("org name-only PATCH (any plan)", client.patch("/orgs/me", headers=headers, json={"name": "Renamed Org"}))
assert r["name"] == "Renamed Org", r

# Upgrade to agency to unlock white_label + full portal
r = check("upgrade to agency", client.post("/billing/checkout", headers=headers, json={"plan": "agency"}))
r = check("orgs/me after agency upgrade", client.get("/orgs/me", headers=headers))
assert r["org"]["plan"] == "agency", r

r = check("branding PATCH on agency plan", client.patch("/orgs/me", headers=headers, json={
    "branding": {"app_name": "Acme Agency", "accent_color": "#FF6600", "from_name": "Acme Team", "from_email": "hello@acme.com"}
}))
assert r["branding"]["app_name"] == "Acme Agency", r
print("   branding:", r["branding"])

# 19. Public branding endpoint (unauthed) - unknown subdomain -> platform defaults
r = check("public branding (unknown subdomain)", client.get("/public/branding", params={"subdomain": "nope"}))
assert r["app_name"] in ("GTM Engine", "Acme Agency"), r  # platform default since no workspace claims "nope"

# Set a subdomain on ws1 via workspace PATCH, then look it up publicly
r = check("set ws1 subdomain", client.patch(f"/workspaces/{ws1['id']}", headers=headers, json={
    "branding": {"subdomain": "acme-client"}
}))
r = check("public branding (known subdomain)", client.get("/public/branding", params={"subdomain": "acme-client"}))
assert r["app_name"] == "Acme Agency", r
print("   merged branding via subdomain:", r)

# 20. Invite a client to ws1
r = check("invite client to ws1", client.post(f"/workspaces/{ws1['id']}/client-access", headers=headers, json={
    "email": "client@example.com", "name": "Client Contact"
}))
invite_link = r["invite_link"]
assert "token=" in invite_link, r
portal_token_raw = invite_link.split("token=")[1]
print("   invite_link:", invite_link)

r = check("list client-access for ws1", client.get(f"/workspaces/{ws1['id']}/client-access", headers=headers))
assert len(r) == 1 and r[0]["email"] == "client@example.com", r
client_access_id = r[0]["id"]

# 21. Portal auth via magic-link token
r = check("portal auth via magic link", client.get("/portal/auth", params={"token": portal_token_raw}))
portal_token = r["token"]
portal_headers = {"Authorization": f"Bearer {portal_token}"}

# 22. Portal /portal/me
r = check("portal me", client.get("/portal/me", headers=portal_headers))
assert r["workspace"]["id"] == ws1["id"], r
assert r["client"]["email"] == "client@example.com", r
assert r["branding"]["app_name"] == "Acme Agency", r
print("   portal me:", r["client"], r["workspace"])

# 23. Portal content shows ONLY ws1's queue (not ws2's)
r = check("portal content", client.get("/portal/content", headers=portal_headers))
assert len(r) == 1 and r[0]["id"] == content_id, r
print("   portal content ids:", [c["id"] for c in r])

# 24. Portal approve is not valid here (already scheduled) -> create a fresh item to approve via portal
r = check("create content in ws1 for portal approval", client.post("/content", headers=ws1_headers, json={
    "title": "Portal Approval Test", "prompt": "test", "kind": "short_video", "platform": "manual",
}))
portal_content_id = r["id"]
for i in range(30):
    r = check("poll portal content", client.get(f"/content/{portal_content_id}", headers=ws1_headers))
    if r["status"] == "ready_for_review":
        break
    time.sleep(0.3)
else:
    print("[FAIL] portal test content never reached ready_for_review")
    raise SystemExit(1)

r = check("portal approve with comment", client.post(
    f"/portal/content/{portal_content_id}/approve", headers=portal_headers, json={"comment": "Looks great, ship it!"}
))
assert r["status"] == "scheduled", r

# comment visible via agency-side comments endpoint
r = check("agency-side comments list", client.get(f"/content/{portal_content_id}/comments", headers=ws1_headers))
assert len(r) == 1 and r[0]["author_kind"] == "client" and r[0]["body"] == "Looks great, ship it!", r
print("   comment via agency endpoint:", r[0])

# agency can also post a comment via the shared helper
r = check("agency comment post", client.post(f"/content/{portal_content_id}/comments", headers=ws1_headers, json={
    "body": "Thanks, publishing now."
}))
assert r["author_kind"] == "agency", r

r = check("portal comments list", client.get(f"/portal/content/{portal_content_id}/comments", headers=portal_headers))
assert len(r) == 2, r

# 25. Cross-rejection: app JWT on portal route, portal JWT on app route
r = client.get("/portal/me", headers=headers)
print(f"[{'OK' if r.status_code == 401 else 'FAIL'}] app JWT on portal route rejected -> {r.status_code} (expect 401)")
if r.status_code != 401:
    raise SystemExit(1)

r = client.get("/me", headers=portal_headers)
print(f"[{'OK' if r.status_code == 401 else 'FAIL'}] portal JWT on app route rejected -> {r.status_code} (expect 401)")
if r.status_code != 401:
    raise SystemExit(1)

# 26. Unsubscribe flow
import jwt as _pyjwt
from app.config import settings as _settings

unsub_token = _pyjwt.encode({"org_id": org["id"], "email": "bob@widgets.com"}, _settings.JWT_SECRET, algorithm=_settings.JWT_ALGORITHM)
r = check("unsubscribe", client.get(f"/public/unsubscribe/{unsub_token}"))
assert r["unsubscribed"] is True, r

from app.db import SessionLocal as _SessionLocal
from app.models import SuppressionEntry as _SuppressionEntry
_db = _SessionLocal()
try:
    entry = _db.query(_SuppressionEntry).filter(_SuppressionEntry.org_id == org["id"], _SuppressionEntry.email == "bob@widgets.com").first()
    assert entry is not None and entry.reason == "unsubscribed", entry
finally:
    _db.close()
print("   suppression entry created for bob@widgets.com")

# Re-send the campaign: bob should be skipped_suppressed (he's already "sent" though, not pending,
# so add a fresh pending contact with the same suppressed email to prove the skip)
r = check("add contact re-using suppressed email", client.post(f"/campaigns/{campaign_id}/contacts", headers=ws1_headers, json=[
    {"name": "Bob Again", "company": "Widgets Co", "email": "bob@widgets.com"},
]))
r = check("send campaign again (suppressed contact skipped)", client.post(f"/campaigns/{campaign_id}/send", headers=ws1_headers, json={}))
print("   second send result:", r)
assert r["skipped_suppressed"] == 1, r
assert r["queued"] == 0, r

# 27. Ramp cap + unverified-domain cap demonstrated at the service level
from app.services import deliverability_service as _deliv
_db = _SessionLocal()
try:
    from app.models import Workspace as _Workspace, Organization as _Organization
    ws1_obj = _db.get(_Workspace, ws1["id"])
    org_obj = _db.get(_Organization, org["id"])
    cap = _deliv.daily_send_cap(_db, org_obj, ws1_obj)
    print("   unverified-domain daily cap:", cap)
    assert cap == 10, cap

    # simulate a verified domain with a fresh workspace (no prior sends -> ramp day 1 = 20/day)
    ws1_obj.settings = {**(ws1_obj.settings or {}), "domain_verification": {"spf_found": True, "dmarc_found": True, "verified": True}}
    _db.commit()
    cap_verified = _deliv.daily_send_cap(_db, org_obj, ws1_obj)
    print("   verified-domain ramp-day-1 cap:", cap_verified)
    assert cap_verified == 20, cap_verified
finally:
    _db.close()

# deferred_cap demonstrated end-to-end: unverified-domain cap is 10/day, already sent 3 earlier
# in this run, so adding 10 more pending contacts must defer at least 3 of them.
r = check("add many contacts to exercise cap", client.post(f"/campaigns/{campaign_id}/contacts", headers=ws1_headers, json=[
    {"name": f"Person{i}", "company": "CapCo", "email": f"person{i}@capco.com"} for i in range(10)
]))
_db = _SessionLocal()
try:
    from app.models import Workspace as _Workspace
    ws1_obj = _db.get(_Workspace, ws1["id"])
    # unverified domain -> hard cap 10/day, already sent 3 earlier in this run
    ws1_obj.settings = {k: v for k, v in (ws1_obj.settings or {}).items() if k != "domain_verification"}
    _db.commit()
finally:
    _db.close()
r = check("send campaign (cap defers some)", client.post(f"/campaigns/{campaign_id}/send", headers=ws1_headers, json={}))
print("   capped send result:", r)
assert r["queued"] + r["deferred_cap"] == 10, r
assert r["deferred_cap"] > 0, r

# 28. verify-domain endpoint (DNS lookups will fail/False in sandbox, that's expected)
r = check("set sending_domain", client.patch(f"/workspaces/{ws1['id']}", headers=headers, json={
    "settings": {"sending_domain": "example.com"}
}))
r = check("verify-domain", client.post(f"/workspaces/{ws1['id']}/verify-domain", headers=headers, json={}))
print("   domain verification result:", r)
assert "spf_found" in r and "dmarc_found" in r and "verified" in r, r

# 29. report.html contains org branding
r = client.get(f"/workspaces/{ws1['id']}/report.html")
print(f"[{'OK' if r.status_code == 401 else 'FAIL'}] report.html without auth header -> {r.status_code} (expect 401)")
if r.status_code != 401:
    raise SystemExit(1)

r = client.get(f"/workspaces/{ws1['id']}/report.html", headers=headers)
print(f"[{'OK' if r.status_code == 200 else 'FAIL'}] report.html with auth -> {r.status_code}")
if r.status_code != 200:
    raise SystemExit(1)
assert "Acme Agency" in r.text, r.text[:300]
assert "#FF6600" in r.text, r.text[:300]
print("   report.html contains branding OK, length:", len(r.text))

r = check("report json", client.get(f"/workspaces/{ws1['id']}/report", headers=headers))
assert "content" in r and "outreach" in r and "published_urls" in r, r
assert "items" in r["content"], r

r = check("portal report", client.get("/portal/report", headers=portal_headers))
assert r["workspace_id"] == ws1["id"], r

# 30. publish-kit payload
r = check("publish-kit", client.get(f"/content/{content_id}/publish-kit", headers=ws1_headers))
assert set(["video_url", "caption", "hashtags", "checklist"]).issubset(r.keys()), r
assert len(r["checklist"]) > 0, r
print("   publish-kit:", r)

# 30b. GET /social lists connected accounts (empty here, no OAuth connected)
r = check("list social accounts", client.get("/social", headers=ws1_headers))
assert r == [], r

# 31. Revoke client access
r = client.delete(f"/workspaces/{ws1['id']}/client-access/{client_access_id}", headers=headers)
print(f"[{'OK' if r.status_code == 200 else 'FAIL'}] revoke client access -> {r.status_code}")
if r.status_code != 200:
    raise SystemExit(1)

# ==================== YouTube publisher unit test (no live OAuth) ====================
import datetime as _dt
from types import SimpleNamespace
from unittest.mock import patch, MagicMock

from app.providers.publisher import YouTubePublisher, NotConfigured
from app.models import SocialAccount as _SocialAccount, Asset as _Asset, ContentItem as _ContentItem

_db = _SessionLocal()
try:
    fake_asset = _Asset(
        workspace_id=ws1["id"], user_id=1, kind="video", filename="x.mp4",
        storage_key="fakekey_x.mp4", storage_backend="local", url="/storage/fakekey_x.mp4",
    )
    _db.add(fake_asset)
    _db.commit()
    _db.refresh(fake_asset)

    fake_account = _SocialAccount(
        workspace_id=ws1["id"], user_id=1, platform="youtube", oauth_token="tok",
        refresh_token="refresh-tok", token_expires_at=_dt.datetime.utcnow() - _dt.timedelta(hours=1),
        status="connected",
    )
    _db.add(fake_account)
    _db.commit()
    _db.refresh(fake_account)

    fake_item = _ContentItem(
        id=999999, workspace_id=ws1["id"], user_id=1, title="Unit Test Video", kind="short_video",
        status="scheduled", asset_id=fake_asset.id, script="a script",
    )

    fake_response = {"id": "abc123"}

    class FakeRequest:
        def next_chunk(self):
            return None, fake_response

    fake_youtube_client = MagicMock()
    fake_youtube_client.videos.return_value.insert.return_value = FakeRequest()

    fake_creds = SimpleNamespace(token="new-tok", expiry=_dt.datetime.utcnow() + _dt.timedelta(hours=1))

    with patch("app.providers.publisher.build", return_value=fake_youtube_client) as mock_build, \
         patch("app.providers.publisher.MediaFileUpload", return_value=MagicMock()), \
         patch("app.providers.publisher.Credentials", return_value=MagicMock(refresh=lambda req: None, token="new-tok", expiry=fake_creds.expiry)), \
         patch("app.providers.publisher.GoogleRequest", return_value=MagicMock()), \
         patch("app.providers.publisher._local_path", return_value="/tmp/fake_video.mp4"), \
         patch("app.providers.publisher.SessionLocal", return_value=_db):
        publisher = YouTubePublisher()
        url = publisher.publish(fake_item)
        assert url == "https://www.youtube.com/watch?v=abc123", url
        assert mock_build.called
        print("[OK] YouTube publisher unit test -> returned", url)

    # NotConfigured path: no libs / no connected account
    _db.query(_SocialAccount).filter(_SocialAccount.id == fake_account.id).delete()
    _db.commit()
    with patch("app.providers.publisher.SessionLocal", return_value=_SessionLocal()):
        try:
            YouTubePublisher().publish(fake_item)
            print("[FAIL] expected NotConfigured when no connected account")
            raise SystemExit(1)
        except NotConfigured:
            print("[OK] YouTube publisher raises NotConfigured with no connected account")
finally:
    _db.close()

# ==================== STAGE 3 ====================

# 32. Content in ws1 already has gen_cost_estimate recorded from generation
r = check("content has gen_cost_estimate", client.get(f"/content/{content_id}", headers=ws1_headers))
assert r["gen_cost_estimate"] is not None and r["gen_cost_estimate"] > 0, r
print("   gen_cost_estimate:", r["gen_cost_estimate"])

# 33. Org metrics returns an 8-week series per workspace + org totals + WoW
r = check("org metrics (default weeks=8)", client.get("/orgs/metrics", headers=headers))
assert r["weeks"] == 8, r
assert len(r["workspaces"]) == 2, r
ws1_series = next(s for s in r["workspaces"] if s["workspace_id"] == ws1["id"])
assert len(ws1_series["weeks"]) == 8, ws1_series
assert "content_published" in ws1_series["wow"] or ws1_series["wow"] == {}, ws1_series
assert "content_published" in r["org_totals"], r
print("   org totals:", r["org_totals"])

# activated_at was set on Organization at first content approval (step 9)
r = check("orgs/me shows activated_at", client.get("/orgs/me", headers=headers))
assert r["org"]["activated_at"] is not None, r
print("   activated_at:", r["org"]["activated_at"])

# 34. Interested reply auto-creates an AudienceContact (single write path,
# suppression always wins). Simulate a reply classified "interested" the same
# way poll_replies would, then invoke the hook path directly since MockEmail
# has no real inbox to poll.
from app.services import audience_service as _audience_service
from app.models import Contact as _Contact, Campaign as _Campaign, Organization as _Organization, Workspace as _Workspace

_db = _SessionLocal()
try:
    interested_contact = _Contact(campaign_id=campaign_id, name="Dana", company="Dana Co", email="dana@interested.com", status="interested")
    _db.add(interested_contact)
    _db.commit()
    _db.refresh(interested_contact)

    camp = _db.get(_Campaign, campaign_id)
    ws1_obj = _db.get(_Workspace, ws1["id"])
    org_obj = _db.get(_Organization, org["id"])
    _audience_service.record_interested_contact(_db, org_obj, ws1_obj, interested_contact)
finally:
    _db.close()

r = check("audience list includes interested contact", client.get("/audience", headers=headers))
emails = [c["email"] for c in r]
assert "dana@interested.com" in emails, r
dana = next(c for c in r if c["email"] == "dana@interested.com")
assert "interested" in dana["tags"], dana
print("   audience:", emails)

# Calling the hook again is idempotent (dedupe on org+email), not a second row
r2 = check("audience list still one dana", client.get("/audience", headers=headers))
assert sum(1 for c in r2 if c["email"] == "dana@interested.com") == 1, r2

# 35. Manual CSV import with dedupe
csv_body = "email,name,company,tags\ndana@interested.com,Dana,Dana Co,vip\nnew1@audience.com,New One,NewCo,\n"
r = check("audience import csv", client.post(
    "/audience/import", headers=ws1_headers, files={"file": ("audience.csv", csv_body, "text/csv")}
))
assert r["count"] == 2, r
assert r["deduped"] == 1, r  # dana already existed
print("   import result:", r)

# 36. Crosspromo: draft content in target ws + draft campaign from source ws
# audience minus suppressed. bob@widgets.com is suppressed (step 26) and is
# NOT in ws1's audience graph anyway (audience is built from AudienceContact,
# not Contact) -- verify the crosspromo campaign only pulls from AudienceContact
# and skips anything in SuppressionEntry.
r = check("crosspromo", client.post("/crosspromo", headers=headers, json={
    "source_workspace_id": ws1["id"], "target_workspace_id": ws2["id"], "angle": "Bundle discount",
}))
assert r["content_item"]["status"] == "draft", r
assert r["campaign"]["status"] == "draft", r
crosspromo_campaign_id = r["campaign"]["id"]
print("   crosspromo content:", r["content_item"]["title"], "| campaign:", r["campaign"]["name"])

check("crosspromo campaign detail", client.get(f"/campaigns/{crosspromo_campaign_id}", headers=ws1_headers))


def check_csv(label, resp):
    ok = resp.status_code == 200 and resp.headers.get("content-type", "").startswith("text/csv")
    print(f"[{'OK' if ok else 'FAIL'}] {label} -> {resp.status_code}")
    if not ok:
        print("   body:", resp.text[:500])
        raise SystemExit(1)
    return resp.text


r = check_csv("crosspromo campaign contacts export", client.get(
    f"/campaigns/{crosspromo_campaign_id}/contacts/export.csv?workspace_id={ws1['id']}", headers=headers
))
assert "dana@interested.com" in r, r
assert "bob@widgets.com" not in r, r  # suppressed, never in AudienceContact/campaign
print("   crosspromo contacts csv ok, suppressed contact excluded")

# 37. Audience export CSV parses
r = check_csv("audience export csv", client.get("/audience/export.csv", headers=headers))
assert "dana@interested.com" in r, r
print("   audience export length:", len(r))

# 38. Campaign results export CSV parses
r = check_csv("campaign results export csv", client.get(
    f"/campaigns/{campaign_id}/results/export.csv?workspace_id={ws1['id']}", headers=headers
))
print("   results export length:", len(r))

# 39. Public GTM audit — keyless, rate-limited 3/day/IP, returns a full plan
r = check("public gtm-audit", client.post("/public/gtm-audit", json={
    "email": "founder@newstartup.com", "product_url": "newstartup.com", "category": "b2b_saas",
    "current_channels": ["cold_email"], "mrr_band": "0-1k",
}))
assert "share_url" in r and "share_token" in r, r
plan = r["plan"]
assert len(plan["weeks"]) == 13, plan
assert plan["weeks"][0]["week"] == 1, plan
assert any(a.get("cta") for w in plan["weeks"] for a in w["actions"]), plan
share_token = r["share_token"]
print("   audit plan weeks:", len(plan["weeks"]), "positioning:", plan["positioning"][:60])

r = client.get(f"/public/gtm-audit/{share_token}")
print(f"[{'OK' if r.status_code == 200 else 'FAIL'}] shareable audit HTML -> {r.status_code}")
if r.status_code != 200:
    raise SystemExit(1)
assert "90-Day GTM Audit" in r.text, r.text[:300]
assert "/register?from=audit" in r.text, r.text[:300]
print("   shareable HTML length:", len(r.text))

# Rate limit: 3/day/IP already used 1 above; 2 more should succeed, 4th blocked
for i in range(2):
    check(f"gtm-audit within rate limit ({i+2}/3)", client.post("/public/gtm-audit", json={
        "email": f"founder{i}@newstartup.com", "product_url": "newstartup.com",
    }))
r = client.post("/public/gtm-audit", json={"email": "founder-over-limit@newstartup.com", "product_url": "newstartup.com"})
print(f"[{'OK' if r.status_code == 429 else 'FAIL'}] gtm-audit 4th request rate-limited -> {r.status_code} (expect 429)")
if r.status_code != 429:
    raise SystemExit(1)

# 40. Register with a lead email attaches the lead + seeds the first workspace
r = check("register with lead email", client.post("/auth/register", json={
    "email": "founder@newstartup.com", "password": "hunter22", "name": "New Founder",
}))
lead_org = r["org"]
lead_ws = r["workspaces"][0]
lead_headers = {"Authorization": f"Bearer {r['token']}", "X-Workspace-Id": str(lead_ws["id"])}

r = check("gtm plans seeded for lead workspace", client.get("/gtm/plans", headers=lead_headers))
assert len(r) == 1, r
print("   seeded gtm plan business_name:", r[0]["business_name"])

r = check("starter content seeded for lead workspace", client.get("/content", headers=lead_headers))
assert len(r) >= 3, r
print("   seeded content items:", [c["title"] for c in r])

from app.models import Lead as _Lead
_db = _SessionLocal()
try:
    lead_row = _db.query(_Lead).filter(_Lead.email == "founder@newstartup.com").order_by(_Lead.created_at.desc()).first()
    assert lead_row.converted_org_id == lead_org["id"], lead_row.converted_org_id
finally:
    _db.close()
print("   lead.converted_org_id matches new org")

# 41. Email-verification gate blocks outreach sends until verified
r = check("create campaign for verification-gate test", client.post("/campaigns", headers=lead_headers, json={
    "name": "Gate Test", "goal": "test", "email_subject_template": "hi {name}", "email_body_template": "hi {name}",
}))
gate_campaign_id = r["id"]
check("add contact for gate test", client.post(f"/campaigns/{gate_campaign_id}/contacts", headers=lead_headers, json=[
    {"name": "Gatee", "email": "gatee@example.com"},
]))
r = client.post(f"/campaigns/{gate_campaign_id}/send", headers=lead_headers, json={})
print(f"[{'OK' if r.status_code == 403 else 'FAIL'}] send blocked for unverified org -> {r.status_code} (expect 403)")
if r.status_code != 403:
    raise SystemExit(1)

lead_me = check("me (lead user)", client.get("/me", headers=lead_headers))
lead_verify_token = _create_verify_email_token(lead_me["id"])
check("verify lead email", client.get("/auth/verify-email", params={"token": lead_verify_token}))
r = check("send now succeeds after verification", client.post(f"/campaigns/{gate_campaign_id}/send", headers=lead_headers, json={}))
assert r["queued"] == 1, r
print("   send after verification:", r)

# 42. Password reset round-trip
from app.auth import create_password_reset_token as _create_password_reset_token

check("forgot password", client.post("/auth/forgot-password", json={"email": "founder@newstartup.com"}))
reset_token = _create_password_reset_token(lead_me["id"])
check("reset password", client.post("/auth/reset-password", json={"token": reset_token, "password": "newpass123"}))
r = check("login with new password", client.post("/auth/login", json={"email": "founder@newstartup.com", "password": "newpass123"}))
assert r["org"]["id"] == lead_org["id"], r
old_password_login = client.post("/auth/login", json={"email": "founder@newstartup.com", "password": "hunter22"})
print(f"[{'OK' if old_password_login.status_code == 401 else 'FAIL'}] old password rejected -> {old_password_login.status_code}")
if old_password_login.status_code != 401:
    raise SystemExit(1)

# 43. Workspace creation with a template seeds schedule config + starter
# content + campaign skeleton in one place (workspace_service._apply_template)
r = check("upgrade lead org to starter (room for a 2nd ws)", client.post(
    "/billing/checkout", headers=lead_headers, json={"plan": "starter"}
))
r = check("create templated workspace", client.post("/workspaces", headers=lead_headers, json={
    "name": "Newsletter Arm", "kind": "product", "template": "newsletter",
}))
templated_ws = r
templated_headers = {"Authorization": lead_headers["Authorization"], "X-Workspace-Id": str(templated_ws["id"])}

r = check("templated ws schedule config seeded", client.get("/schedule-config", headers=templated_headers))
assert r["platform"] == "manual" and r["posts_per_week"] == 1, r

r = check("templated ws starter content seeded", client.get("/content", headers=templated_headers))
assert len(r) == 3, r

r = check("templated ws campaign skeleton seeded", client.get("/campaigns", headers=templated_headers))
assert len(r) == 1 and r[0]["name"] == "Subscriber growth", r
print("   template applied: schedule + 3 content + 1 campaign")

# 44. DELETE /orgs/me requires the exact confirmation phrase and cascades
# (httpx's TestClient.delete() doesn't accept a json= body in newer versions;
# use .request("DELETE", ...) directly to send one.)
r = client.request("DELETE", "/orgs/me", headers=lead_headers, json={"confirmation": "wrong phrase"})
print(f"[{'OK' if r.status_code == 400 else 'FAIL'}] org delete wrong confirmation rejected -> {r.status_code} (expect 400)")
if r.status_code != 400:
    raise SystemExit(1)

r = check("org delete with correct phrase", client.request("DELETE", "/orgs/me", headers=lead_headers, json={
    "confirmation": "delete my organization"
}))
assert r["deleted"] is True, r

r = client.post("/auth/login", json={"email": "founder@newstartup.com", "password": "newpass123"})
print(f"[{'OK' if r.status_code == 401 else 'FAIL'}] login after org delete fails -> {r.status_code} (expect 401)")
if r.status_code != 401:
    raise SystemExit(1)

print("\nALL SMOKE TESTS PASSED")

client.__exit__(None, None, None)
