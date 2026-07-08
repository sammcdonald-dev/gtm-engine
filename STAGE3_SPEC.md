# Stage 3 Spec — Portfolio Intelligence + Self-Serve Launch

Goal: productize the portfolio-operator story (cross-workspace intelligence, cross-promo, GTM Audit lead magnet) and harden for public self-serve. Builds on Stages 1-2. Same rules: DRY, services layer, provider pattern, mock-mode everywhere, owner-readable code.

## 1. Org dashboard v2 — cross-portfolio intelligence
- Add `gen_cost_estimate` (float, nullable) to ContentItem — content service records a rough cost per generation (provider-reported tokens × configured rate, or flat mock estimate). No billing precision needed; trend matters.
- `app/services/metrics_service.py`: per-workspace weekly series (last 8 weeks): content published, cost per published asset, outreach sent/replies/interested, approval rate. Computed on the fly from existing tables — no snapshot infrastructure in MVP; keep queries indexed and in one module.
- `GET /orgs/metrics?weeks=8` → series per workspace + org totals + WoW deltas.
- Frontend `/dashboard`: add trend sparklines + WoW arrows per workspace card, org-level "what's working" strip (best workspace by interested-leads trend, worst approval rate). Tailwind + inline SVG sparklines — no chart library.

## 2. Shared audience graph + cross-promo engine
- New table **AudienceContact**: id, org_id FK, email (unique per org), name, company, source_workspace_id FK, tags (JSON), created_at. Populated automatically when outreach contacts reply `interested` (service hook, not a second write path) + manual import endpoint. Suppression list (Stage 2) always wins.
- ```
  GET  /audience?tag=&source_workspace= -> [AudienceContact]
  POST /audience/import (CSV) -> {count, deduped}
  POST /crosspromo {source_workspace_id, target_workspace_id, angle?} ->
       {content_item (draft in target ws), campaign (draft, contacts = source ws audience minus suppressed)}
  ```
- Cross-promo service reuses content_service.create + outreach services verbatim — it only assembles inputs (LLM prompt: "audience of X, promoting Y"). Drafts land in the normal review queue; nothing auto-sends. This feature is the portfolio-operator moat: one owner, many products, shared audience.

## 3. 90-Day GTM Audit (public lead magnet)
- New table **Lead**: id, email, product_url, inputs (JSON), plan (JSON), converted_org_id (nullable), created_at.
- Public, heavily rate-limited (3/day/IP): `POST /public/gtm-audit {email, product_url, category, current_channels[], mrr_band}` → extends the existing gtm engine: playbook selection + LLM tailoring into a 90-day week-by-week plan {positioning, quick_wins[], channel_sequence[], weeks: [{week, theme, actions[]}], kpis[]}. Stored on Lead; response returns a signed shareable URL `GET /public/gtm-audit/{token}` rendering a branded HTML plan (reuse Stage 2 report HTML pattern).
- Every plan action that maps to a product feature carries a `cta` field ("Start this content pipeline") linking to /register?from=audit. On register with a matching email, attach lead → seed the new org's first workspace with the plan (GTMPlan row + suggested content prompts).
- Frontend: public `/audit` page — intake form, loading state, rendered plan, share button, conversion CTAs. MockLLM path must still produce a complete plan.

## 4. Onboarding & activation
- `app/gtm/templates.py`: 3 workspace templates (saas_product, client_smb, newsletter) — each seeds ScheduleConfig defaults + 3 starter content prompts + a suggested campaign skeleton.
- `POST /workspaces` accepts optional `template` key; template application lives in workspace_service (one place).
- First-run wizard (frontend): after register → pick template → auto-generate first content item → land on review queue with a "this is the loop" callout. Skippable. Track `activated_at` on Organization (first content approved) — the metric that matters.

## 5. Self-serve hardening (blockers for strangers using it)
- Email verification: `verified_at` on User; register sends signed verify link (email provider, mock logs it); unverified orgs capped at free plan behaviors + no outreach sends.
- Password reset: standard signed-token flow, `/forgot-password` + `/reset-password` pages.
- Org deletion: `DELETE /orgs/me` (owner, confirmation phrase) — cascade delete; storage objects best-effort cleaned.
- CSV exports: contacts + audience + campaign results (`GET .../export.csv`) — one shared csv helper in `app/services/export_service.py`.
- Legal boilerplate pages: /terms, /privacy (static, clearly marked as templates for the owner to review — NOT legal advice).

## 6. Launch surface
- Public marketing pages (frontend, static, SEO meta + OG tags): `/for-agencies` (white-label + portal story), `/for-founders` (portfolio + cross-promo story), `/pricing` (three tiers wired to real Stripe price IDs via env, mock-billing fallback intact). Landing page (`/`) updated to segment-split hero with the owner's portfolio as live case study slots (metrics pulled manually for now — no public API).
- `deploy.md` addendum: production checklist (Stripe live keys + webhook, Google OAuth consent screen, SPF/DKIM for platform domain, Sentry, backup cron for Postgres).

## Migration & testing bar
- One Alembic revision `0003_stage3` (AudienceContact, Lead, ContentItem.gen_cost_estimate, User.verified_at, Organization.activated_at).
- Extend `smoke_test.py`: metrics endpoint returns 8-week series → interested reply auto-creates AudienceContact → crosspromo creates draft content + draft campaign excluding suppressed → public gtm-audit (rate-limit headers respected) returns full plan keyless → register with lead email seeds workspace → email-verification gate blocks outreach send until verified → password reset round-trip → CSV exports parse.
- Frontend `npm run build` clean, public pages render without auth. Sandbox rules unchanged.

## Explicitly still deferred
TikTok/Meta OAuth, custom domains (CNAME + certs), team seats/invites beyond owner, GA4/Stripe metrics pull, affiliate program, SOC2 track, mobile.

## Pinned wire shapes

Verified end-to-end against the running backend (`smoke_test.py`, 102/102 checks passing). Field names below are exact — the frontend agent aligns to this section, not to prose above.

### `GET /orgs/metrics?weeks=8`
Auth: `Authorization: Bearer` (app JWT), no `X-Workspace-Id` (org-scoped, all workspaces returned).

```json
{
  "weeks": 8,
  "workspaces": [
    {
      "workspace_id": 1,
      "workspace_name": "My First Product",
      "weeks": [
        {
          "week_start": "2026-06-29",
          "content_published": 0,
          "cost_per_published": null,
          "outreach_sent": 0,
          "outreach_replies": 0,
          "outreach_interested": 0,
          "approval_rate": null
        }
      ],
      "wow": {
        "content_published": 0,
        "outreach_sent": 0,
        "outreach_replies": 0,
        "outreach_interested": 0,
        "approval_rate": null
      }
    }
  ],
  "org_totals": {
    "content_published": 0,
    "outreach_sent": 0,
    "outreach_replies": 0,
    "outreach_interested": 0
  }
}
```
Notes: `weeks[]` is oldest-first, always exactly `weeks` entries (default 8), Monday-aligned UTC `week_start` (ISO date, no time). `wow` is `{}` if fewer than 2 weeks are requested/available, otherwise the last-week-minus-previous-week delta per field (any field can be `null` if either side is `null`). `org_totals` sums `content_published`/`outreach_sent`/`outreach_replies`/`outreach_interested` across all workspaces and all weeks in range — it has no `cost_per_published` or `approval_rate` keys.

### `AudienceContact` (as returned by `GET /audience` and embedded nowhere else)
```json
{
  "id": 1,
  "email": "dana@interested.com",
  "name": "Dana",
  "company": "Dana Co",
  "source_workspace_id": 1,
  "tags": ["interested"],
  "created_at": "2026-07-07T20:26:32.0Z"
}
```
`email` is lowercased + trimmed server-side and unique per `(org_id, email)`. `tags` is a plain string list (dedup on repeated import/hook writes via set-union, not append). `source_workspace_id` is nullable. Populated only via `audience_service.upsert_contact` (manual CSV import or the interested-reply hook in `scheduler.poll_replies`) — never written anywhere else.

`GET /audience?tag=&source_workspace=` -> `AudienceContact[]`, both query params optional.
`POST /audience/import` -> multipart `file` (CSV) or raw CSV body -> `{"count": 2, "deduped": 1}` (`count` = rows processed, `deduped` = rows that matched an existing contact and were merged, not inserted).

### `POST /crosspromo`
Request:
```json
{ "source_workspace_id": 1, "target_workspace_id": 2, "angle": "Bundle discount" }
```
`angle` optional — defaults to `"Cross-promote {target_ws.name} to the {source_ws.name} audience"`.

Response — `content_item` is a full `ContentOut` (status `draft`, generation kicks off async same as any `POST /content`), `campaign` is a full `CampaignOut` (status `draft`, pre-filled subject/body templates, contacts already attached from `source_workspace_id`'s `AudienceContact` list minus anything in `SuppressionEntry` — nothing is sent):
```json
{
  "content_item": {
    "id": 1,
    "title": "Cross-promo: WS2 for My First Product audience",
    "prompt": "Audience of My First Product, promoting WS2. Angle: test angle",
    "kind": "short_video",
    "status": "draft",
    "script": null,
    "asset_id": null,
    "source_asset_ids": [],
    "platform": null,
    "social_account_id": null,
    "scheduled_at": null,
    "published_at": null,
    "platform_url": null,
    "error": null,
    "gen_cost_estimate": null,
    "created_at": "2026-07-07T20:28:32.5Z",
    "asset_url": null,
    "needs_publish_kit": false
  },
  "campaign": {
    "id": 1,
    "name": "Cross-promo: WS2",
    "goal": "Introduce WS2 to My First Product's audience",
    "email_subject_template": "Thought you'd like WS2, {name}",
    "email_body_template": "Hi {name},\n\nGiven your interest in My First Product, wanted to introduce WS2 — test angle\n\nBest,",
    "status": "draft",
    "created_at": "2026-07-07T20:28:32.5Z"
  }
}
```
Contacts attached to the new campaign are visible via the normal `GET /campaigns/{id}` / contacts-export flow, not returned inline on this response.

### `POST /public/gtm-audit` (public, keyless, rate-limited 3/day/IP -> 429 on the 4th)
Request:
```json
{
  "email": "founder@newstartup.com",
  "product_url": "newstartup.com",
  "category": "b2b_saas",
  "current_channels": ["cold_email"],
  "mrr_band": "0-1k"
}
```
All fields except `email` optional (`current_channels` defaults to `[]`).

Response:
```json
{
  "share_token": "<jwt, scope=gtm_audit_share>",
  "share_url": "http://localhost:3000/public/gtm-audit/<share_token>",
  "plan": {
    "positioning": "newstartup.com helps 0-1k achieve results faster with a focused b2b saas offering.",
    "quick_wins": ["Keyword research for top 10 buyer questions", "..."],
    "channel_sequence": ["blog", "community", "email", "linkedin", "seo", "..."],
    "weeks": [
      {
        "week": 1,
        "theme": "Foundations & positioning",
        "actions": [
          { "action": "Keyword research for top 10 buyer questions", "playbook": "Content-led SEO", "cta": "Start this content pipeline", "cta_link": "/register?from=audit" },
          { "action": "Publish 2 cornerstone articles", "playbook": "Content-led SEO", "cta": null, "cta_link": null }
        ]
      }
    ],
    "kpis": ["activation rate", "trial-to-paid", "..."]
  }
}
```
`plan.weeks` always has exactly 13 entries (`week` 1-13, 1-indexed), each with exactly 3 `actions`. Only some actions carry a non-null `cta`/`cta_link` (the ones tied to a product feature); `cta_link` is always `/register?from=audit` when present. `channel_sequence` and `kpis` are alphabetically-sorted deduped lists, not ordered by priority.

### `GET /public/gtm-audit/{token}` (public, keyless)
Returns `200 text/html` (branded standalone page, inline CSS, no auth) built from the stored `Lead.plan`, or `404 application/json {"detail": "..."}` if the token is invalid/unknown/wrong-scope. Not JSON — do not `fetch().json()` this endpoint; render/iframe it or link to it directly.

### Template keys accepted by `POST /workspaces`
Request: `{"name": "...", "kind": "product"|"client", "template": "saas_product"|"client_smb"|"newsletter"|null}`. `template` is optional; omitting it or passing an unrecognized key creates a bare workspace with no seeded data (unrecognized keys are silently ignored, not rejected). Recognized keys: `saas_product`, `client_smb`, `newsletter` (see `app/gtm/templates.py` for exactly what each seeds — schedule config + 3 starter `ContentItem` drafts + 1 draft `Campaign` skeleton).

### Verify-email / password-reset endpoints
```
GET  /auth/verify-email?token=<jwt>          -> 200 UserOut (includes verified_at)  |  400 if invalid/expired
POST /auth/forgot-password {"email": "..."}  -> 200 {"sent": true}   (always 200, never leaks whether the email exists)
POST /auth/reset-password  {"token": "<jwt>", "password": "newpass123"} -> 200 {"reset": true}  |  400 if invalid/expired
```
Verify-email and password-reset links are both signed JWTs delivered via `email_provider.send(...)` (MockEmail just logs them) as `{FRONTEND_URL}/verify-email?token=...` and `{FRONTEND_URL}/reset-password?token=...` respectively — the frontend reads `token` off the query string and POSTs/GETs it to the endpoints above. Verify-email tokens are valid 7 days, password-reset tokens 1 hour.

### CSV export endpoints
```
GET /audience/export.csv                                          -> text/csv (org-wide audience graph)
GET /campaigns/{campaign_id}/contacts/export.csv?workspace_id=<id> -> text/csv (one campaign's contact list)
GET /campaigns/{campaign_id}/results/export.csv?workspace_id=<id> -> text/csv (one campaign's outreach message log)
```
All three are plain `Authorization: Bearer` + (for the two campaign exports) an explicit `?workspace_id=` query param instead of the usual `X-Workspace-Id` header — these are meant to be used as direct browser-navigation downloads (`<a href>`), which can't attach custom headers, so workspace scoping rides in the URL and auth rides through `get_current_user`'s `?token=` query-param fallback (same mechanism as media endpoints) when no `Authorization` header is present. `audience/export.csv` needs no `workspace_id` (org-scoped). Response `Content-Disposition: attachment; filename="..."`.

### `DELETE /orgs/me`
Request body: `{"confirmation": "delete my organization"}` (exact phrase, case-insensitive, whitespace-trimmed) -> `400` on mismatch, `200 {"deleted": true}` on match. Owner-role only (403 otherwise). Cascades workspaces, content, assets (best-effort storage cleanup), campaigns, contacts, outreach messages, GTM plans, schedule configs, social accounts, client access, audience contacts, and suppression entries. Does **not** delete the `User` row itself (a user can own/belong to a future org later) — logging in as that user after org delete now correctly returns `401` (fixed: previously 500'd on the orphaned membership lookup).
