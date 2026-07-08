# Stage 2 Spec — White-Label Layer + Client Approval Portal

Goal: agencies run real clients on the platform under their own brand. Builds directly on Stage 1 (see STAGE1_SPEC.md). Same priorities: DRY, thin routers, logic in `app/services/`, provider pattern with mock fallbacks, owner-readable code.

## 1. Branding engine
- Add `branding` JSON to **Organization** (Workspace already has one): `{app_name?, logo_url?, accent_color?, from_name?, from_email?, subdomain?}`. Workspace.branding overrides org.branding (one merge helper in `app/services/branding_service.py`, used everywhere — never merge inline).
- `PATCH /orgs/me {name?, branding?}` (owner/admin).
- Public, unauthed `GET /public/branding?subdomain=` → merged org branding for portal/login theming. Unknown subdomain → default platform branding.
- Frontend: theme via CSS variables set from branding (accent color, logo, app name) in a single `BrandingProvider`; applies to the portal (below) and the authed app. No per-tenant builds.
- Outbound email (outreach + system): from_name/from_email come from the branding merge; fall back to platform defaults.

## 2. Client approval portal (the killer feature)
- New table **ClientAccess**: id, workspace_id FK, email, name, token_hash, expires_at, last_seen_at, created_at. Unique (workspace_id, email). This is NOT a Membership — clients never see the org.
- Magic-link flow: `POST /workspaces/{id}/client-access {email, name}` (agency invites; returns invite link in mock-email mode) → client hits `GET /portal/auth?token=` → short-lived portal JWT with claims `{client_access_id, workspace_id, scope: "portal"}`. Separate dep `CurrentPortalClient` in `app/tenancy.py` — portal endpoints accept ONLY portal JWTs, app endpoints reject them.
- Portal API (all scoped to the token's workspace):
```
GET  /portal/me -> {workspace, branding (merged), client}
GET  /portal/content?status= -> review queue + published calendar data
POST /portal/content/{id}/approve | /reject {comment?}
GET  /portal/report?month= -> same payload as agency report (read-only)
```
- Approve/reject MUST reuse the existing content service functions — portal adds an author trail, not new state logic.
- New table **ContentComment**: id, content_item_id FK, author_kind (agency|client), author_name, body, created_at. Surfaced in both portal and app content detail.
- Frontend: new route group `app/portal/` — no sidebar, mobile-first, branded via BrandingProvider: review queue with video preview + approve/reject + comment, published list, report view. Magic-link landing page. Agency side: "Client access" section on workspace settings tab (invite, revoke, copy link).

## 3. Real publishing — YouTube OAuth
- `google-api-python-client` + `google-auth-oauthlib` (guarded imports, optional in requirements).
- Endpoints: `GET /social/youtube/auth-url` (state carries workspace_id), `GET /social/youtube/callback` → stores tokens on SocialAccount (platform=youtube), `DELETE /social/{id}` to disconnect.
- `YouTubePublisher` implements the existing Publisher interface: resumable upload, title/description from ContentItem, sets platform_url on success, refreshes tokens via refresh_token. Env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, OAUTH_REDIRECT_BASE.
- Scheduler publish job: if workspace has a connected account for the item's platform → publish; else item stays `approved` with a "needs publish kit" flag. Wire contract: `ContentItem` has no new DB column for this — the scheduler stores a `NEEDS_PUBLISH_KIT:` marker prefix in `error`, but the API layer (`ContentOut` in `app/schemas.py`) MUST split that back out into a real `needs_publish_kit: bool` field and clean the marker out of `error` before it reaches any client. Frontend reads `ContentItem.needs_publish_kit` (lib/types.ts) — never the raw `error` string — to decide whether to render `PublishKitPanel`.
- **Publish kit fallback** (platforms without API access): `GET /content/{id}/publish-kit` → {video_url, caption, hashtags, checklist[]} rendered as a copy-paste panel in content detail + portal; existing mark-published closes the loop.
- `GET /social` lists the workspace's connected accounts (`SocialAccountOut[]`, scoped like every other workspace-owned resource) — required by the "Connected accounts" settings section; don't ship YouTube OAuth without it.
- Endpoints the frontend renders as plain browser navigations rather than `fetch()` calls (`GET /assets/{id}/file` via `<img>`/`<video src>`, `GET /workspaces/{id}/report.html` via `<a href>`) can't carry an `Authorization` header. Both accept the same JWT via a `?token=` query-param fallback (checked only when no header is present) — see `app/deps.py get_current_user` and `app/tenancy.py get_workspace_for_app_or_portal`. `/assets/{id}/file` in particular must accept EITHER an app JWT or a portal JWT, since the client portal also renders asset previews.

## 4. White-label reporting
- `app/services/report_service.py`: monthly per-workspace aggregate {content: shipped/approved/rejected counts + list, outreach: sent/replies/interested + classified replies, published URLs}. One function, consumed by three surfaces: agency report page, portal report, and `GET /workspaces/{id}/report.html?month=` — a self-contained branded HTML document (inline CSS, logo, accent color) the agency downloads/prints to PDF. No PDF lib in this stage.
- Exact JSON shape (both `GET /workspaces/{id}/report` and `GET /portal/report`): `{workspace_id, month, content: {shipped, approved, rejected, items: ContentItem[]}, outreach: {sent, replies, interested, classified_replies: OutreachMessage[]}, published_urls: string[]}`. `classified_replies` carries the full `OutreachMessage` shape (id, campaign_id, contact_id, direction, subject, body, status, classification, sent_at), not a trimmed projection — the frontend's shared `ReportView` component renders message metadata directly off it.
- Domain verification response (`POST /workspaces/{id}/verify-domain`, and the value persisted at `workspace.settings.domain_verification`): `{spf_found, dmarc_found, verified, checked_at}` — not `spf`/`dmarc`.

## 5. Deliverability guardrails (must ship before any real agency sends)
- New table **SuppressionEntry**: id, org_id, email, reason (unsubscribed|bounced|manual), created_at. Unique (org_id, email). Checked in outreach send service — suppressed contacts are skipped and marked, never silently dropped.
- Unsubscribe: every outbound outreach email gets a footer link `GET /public/unsubscribe/{token}` (signed token: org_id+email, no login) → adds suppression entry + confirmation page. Footer injection lives in the email provider layer so no send path can bypass it.
- Sending domain verification: `POST /workspaces/{id}/verify-domain` → dnspython checks SPF record exists and DMARC record exists for settings.sending_domain; stores result + checked_at in workspace.settings. UI shows verified/unverified badge.
- Volume ramp: `app/services/deliverability_service.py` — per-workspace daily send cap = min(plan cap, ramp schedule by days-since-first-send: d1-3: 20, d4-7: 50, w2: 100, then 200). Unverified domain caps at 10/day. Send endpoint returns per-run summary {queued, skipped_suppressed, deferred_cap}.
- Bounce handling: IMAP poll job also detects bounce notifications (simple subject/from heuristics), marks contact bounced + suppresses.

## 6. Plans update
`plans.py`: free {1 ws, 10 gen}, starter {3 ws, 100 gen}, agency {25 ws, 1000 gen, client portal ✓, white-label ✓}. Gate portal invites + branding PATCH behind agency plan (starter gets portal for 1 workspace as a taste). Same enforce_limit helper, new keys — no new enforcement pattern. 402 on limit as established.

## Migration & testing bar
- One Alembic revision `0002_stage2` (ClientAccess, ContentComment, SuppressionEntry, Organization.branding).
- Extend `smoke_test.py`: invite client → portal auth via magic link → portal sees ONLY its workspace's review queue → approve with comment → comment visible app-side → app JWT rejected on portal routes and vice versa → unsubscribe flow suppresses → next send skips suppressed + respects ramp cap → report.html renders with org branding → publish-kit payload complete. YouTube publisher: unit-test the service with a faked API client (no live OAuth in tests).
- Frontend `npm run build` clean. Sandbox rules unchanged (venv + sqlite in /tmp; mount blocks deletes).
