# Stage 1 Spec — Multi-Workspace Tenancy

Refactor the existing app (see ARCHITECTURE.md, PRODUCT_ROADMAP.md Stage 1) from single-user to Org → Workspace tenancy. Priorities: DRY, clean organized folders, readable code — the owner will work in this codebase directly.

## Tenancy model
New tables:
- **Organization**: id, name, owner_id FK, plan (free|starter|agency, default free), stripe_customer_id (nullable), created_at.
- **Workspace**: id, org_id FK, name, kind (product|client), branding (JSON, default {}), settings (JSON: llm_key?, smtp overrides?, sending_domain?), created_at.
- **Membership**: id, user_id FK, org_id FK, role (owner|admin|member|client_viewer). Unique (user_id, org_id).

Add `workspace_id` FK (indexed, non-null) to: ContentItem, Asset, Campaign, GTMPlan, ScheduleConfig, SocialAccount. Contact/OutreachMessage inherit scope via campaign_id — do NOT add redundant FKs.

Registration flow: create User + personal Organization ("<name>'s Org") + Membership(owner) + default Workspace ("My First Product", kind=product). Login response adds `org` and `workspaces` so the frontend needs no extra round-trips.

## Request scoping (DRY — this is the core pattern)
`app/tenancy.py`:
- `CurrentOrg` dep: resolves org from the authed user's membership (MVP: users belong to exactly one org).
- `CurrentWorkspace` dep: reads `X-Workspace-Id` header, verifies it belongs to CurrentOrg, 403 otherwise, 400 if missing.
- All existing domain routers take `ws: CurrentWorkspace` and filter/insert by `ws.id`. No router builds its own tenancy checks — everything goes through these two deps.
- Keep routers thin: move any query/mutation logic >~10 lines into `app/services/` modules (content_service.py, outreach_service.py, etc.) so routers read as: parse → call service → return schema.

## New/changed API
```
POST /auth/register, /auth/login -> {token, user, org, workspaces}
GET  /orgs/me -> {org, plan, usage: {workspaces, generations_this_month}, limits}
GET  /orgs/dashboard -> [{workspace, stats: {content_by_status, campaigns, sent, replies, interested}}]
GET  /workspaces -> [Workspace]
POST /workspaces {name, kind} -> Workspace (enforce plan limit)
PATCH /workspaces/{id} {name?, kind?, branding?, settings?} -> Workspace
DELETE /workspaces/{id} (owner/admin; refuse deleting last workspace)
POST /billing/checkout {plan} -> {url}
POST /billing/webhook  (Stripe signature verified when STRIPE_WEBHOOK_SECRET set)
```
All existing domain endpoints (content, assets, campaigns, gtm, schedule-config) now REQUIRE `X-Workspace-Id`. Response schemas unchanged otherwise.

## Plan gating
`app/plans.py`: `PLANS = {free: {max_workspaces: 1, generations_per_month: 10}, starter: {3, 100}, agency: {25, 1000}}`. One reusable dep/helper `enforce_limit(org, "generations_per_month")` used by content create and workspace create. Count generations = ContentItems created this calendar month across the org. Limit-exceeded responses use HTTP **402 Payment Required** (not 403 — 403 is reserved for tenancy/role violations like cross-org workspace access or insufficient membership role). Frontend upsell handling (`NewWorkspaceModal.tsx` etc.) must check `err.status === 402`.

## Billing
`app/providers/billing.py` following the existing provider pattern: `StripeBilling` (guarded stripe import, active when STRIPE_SECRET_KEY set) / `MockBilling` (checkout returns `{url: "/settings?upgraded=<plan>"}` and immediately sets org.plan — clearly logged as mock). Webhook handler updates org.plan on subscription events.

## Migrations & infra
- Alembic: init + single initial revision reflecting the FULL new schema (fresh start; existing dev DBs are disposable). `create_all` removed from startup; README documents `alembic upgrade head`.
- DATABASE_URL default stays sqlite for dev; docs note Postgres for prod. Migration must be dialect-portable (no server_default tricks that break sqlite).
- Rate limiting: slowapi, sane defaults (e.g. 5/min auth, 60/min general) — one place, `app/main.py`.
- Sentry: init in main.py only when SENTRY_DSN set (guarded import).
- Deploy scaffolding (do not deploy): `backend/Dockerfile`, `backend/fly.toml`, `frontend/Dockerfile`, root `deploy.md` (Fly.io backend+Postgres, Tigris env vars, Vercel frontend).

## Frontend
- `lib/api.ts`: attach `X-Workspace-Id` from active workspace (localStorage `gtm_workspace_id`); on 401 → /login as today.
- `lib/workspace-context.tsx`: active workspace state, list from login payload / GET /workspaces, switcher persists selection.
- Sidebar: workspace switcher dropdown at top (name + kind badge, "+ New workspace" respecting plan limit with upsell hint).
- `/dashboard` becomes ORG dashboard: card per workspace from GET /orgs/dashboard (stats + jump-in button) + org usage vs limits bar.
- New `/workspace` page (or /dashboard/[id] — builder's choice, keep it simple): the old per-workspace dashboard.
- `/settings`: tabs — Workspace (existing schedule config + workspace name/kind/sending domain) | Organization (plan, usage, upgrade buttons → /billing/checkout, members list read-only) .
- Keep components small and colocated in `components/`; shared fetch/format helpers in `lib/`. No duplicated fetch logic in pages.

## Testing bar
Backend agent updates `smoke_test.py`: register → gets default workspace → create 2nd workspace fails on free plan → mock-upgrade to starter via /billing/checkout → create 2nd workspace OK → content in ws1 invisible from ws2 (isolation check) → org dashboard aggregates both. Frontend: `npm run build` clean.
Sandbox notes: run SQLite + venv from /tmp (the mount breaks SQLite locking and blocks deletes); never create venv/node_modules churn beyond what exists.
