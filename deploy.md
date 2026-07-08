# Deployment

Scaffolding only — nothing here has been run. This documents how to deploy the backend to Fly.io (with Fly Postgres) and Tigris object storage, and the frontend to Vercel.

## Backend — Fly.io

1. Install `flyctl` and authenticate: `fly auth login`.
2. From `backend/`, launch the app (uses the existing `fly.toml` and `Dockerfile`):
   ```
   fly launch --no-deploy
   ```
3. Provision Fly Postgres and attach it (this sets `DATABASE_URL` automatically):
   ```
   fly postgres create --name gtm-engine-db
   fly postgres attach gtm-engine-db
   ```
4. Set remaining secrets:
   ```
   fly secrets set \
     JWT_SECRET=<random 32+ char string> \
     CORS_ORIGINS=https://<your-vercel-domain> \
     FRONTEND_URL=https://<your-vercel-domain> \
     ANTHROPIC_API_KEY=... \
     STRIPE_SECRET_KEY=... \
     STRIPE_WEBHOOK_SECRET=... \
     STRIPE_PRICE_ID_STARTER=... \
     STRIPE_PRICE_ID_AGENCY=... \
     SENTRY_DSN=...
   ```
5. Deploy: `fly deploy`. The Dockerfile's `CMD` runs `alembic upgrade head` before starting uvicorn, so migrations apply automatically on every deploy.
6. Scale/verify: `fly status`, `fly logs`.

## Object storage — Tigris

Tigris is S3-compatible; the backend's `S3Storage` provider activates automatically once these env vars are set (also via `fly secrets set`):

```
AWS_ENDPOINT_URL_S3=https://fly.storage.tigris.dev
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=auto
BUCKET_NAME=gtm-engine-assets
```

Create the bucket via the Fly dashboard (Tigris is available as a Fly storage add-on) or `fly storage create`. Without these vars, the app falls back to local disk storage under `STORAGE_DIR` — fine for dev, not for production (ephemeral across deploys unless a volume is mounted, as configured in `fly.toml`).

## Frontend — Vercel

1. Import the repo in Vercel, set the project root to `frontend/`.
2. Environment variable:
   ```
   NEXT_PUBLIC_API_URL=https://<your-fly-app>.fly.dev
   ```
3. Deploy. Vercel builds and hosts the Next.js app; no server process to manage.
4. Update the backend's `CORS_ORIGINS` and `FRONTEND_URL` secrets to match the final Vercel domain.

## Stripe webhook

Point a Stripe webhook endpoint at `https://<your-fly-app>.fly.dev/billing/webhook`, subscribed to `customer.subscription.created` and `customer.subscription.updated`. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.

## Notes

- `DATABASE_URL` defaults to SQLite for local dev; Fly Postgres attachment overrides it to a Postgres URL in production — no code changes needed since SQLAlchemy/Alembic are dialect-agnostic here (the initial migration avoids Postgres- or SQLite-only constructs).
- Nothing in this file has been executed as part of this change; deploying is a manual follow-up step for the app owner.

## Production Checklist

Scaffolding above gets the app running; these five items are what's left before real traffic/money should touch it. None of this has been executed — treat it as a checklist for the app owner to work through before/around launch.

### 1. Stripe live keys + webhook

- In the Stripe dashboard, switch from test mode to live mode and generate live keys.
- `fly secrets set STRIPE_SECRET_KEY=sk_live_...` (replacing the test key) plus live `STRIPE_PRICE_ID_STARTER` / `STRIPE_PRICE_ID_AGENCY` (live-mode prices are separate objects from test-mode ones — copy the live price IDs, not the test ones).
- Create a **second**, live-mode webhook endpoint at `https://<your-fly-app>.fly.dev/billing/webhook` (the test-mode webhook from the section above only fires for test-mode events). Subscribe it to `customer.subscription.created` and `customer.subscription.updated`.
- `fly secrets set STRIPE_WEBHOOK_SECRET=whsec_...` with the **live** endpoint's signing secret (different from the test one).
- Send a real $1 test subscription end-to-end (checkout -> webhook -> `org.plan` upgraded) before announcing launch, then refund it.

### 2. Google OAuth consent screen (production verification)

- Needed once `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are set for the YouTube publisher (see `.env.example`).
- In Google Cloud Console > APIs & Services > OAuth consent screen, the app starts in "Testing" mode, which caps it at 100 explicitly-added test users and shows an "unverified app" warning to everyone else.
- To go to "Production" status: fill in the app homepage, privacy policy (`/privacy`), and terms of service (`/terms`) URLs (both already exist as routes in the frontend), add the YouTube scopes actually used, and submit for verification.
- Google's verification review can take 1-2 weeks (longer if sensitive/restricted scopes are involved) — start this well before you need real users connecting YouTube accounts, not the day of launch.
- Until verified, only test users added explicitly in the consent screen config can complete the OAuth flow.

### 3. SPF/DKIM records for the sending domain

- Applies once `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are set (currently unset, so `MockEmail` just logs sends — see `.env.example`).
- Whatever domain appears in the `From:` address (typically matching `FRONTEND_URL`'s domain) needs:
  - An **SPF** TXT record authorizing your SMTP provider's sending servers (e.g. `v=spf1 include:_spf.<provider>.com ~all`).
  - A **DKIM** TXT record (provider-generated selector + public key) so outbound mail is signed.
  - Ideally a **DMARC** TXT record (`v=DMARC1; p=quarantine; rua=mailto:...`) once SPF/DKIM are confirmed passing, to get delivery reports and reduce spam-folder placement.
- Verify with your SMTP provider's domain-verification tool, then send a real test email (register flow, forgot-password flow) to a Gmail and an Outlook address and confirm it lands in the inbox, not spam — this app sends verification and password-reset links, so deliverability directly gates account access.

### 4. Sentry (or equivalent) error tracking

- `SENTRY_DSN` is already wired up in `backend/app/main.py` (`sentry_sdk.init(...)` runs automatically whenever the env var is set — no code changes needed).
- Create a Sentry project (or use an existing org), copy its DSN, and `fly secrets set SENTRY_DSN=https://...@sentry.io/...`.
- Recommended: lower `traces_sample_rate` from the current `1.0` (100% of requests) to something like `0.1`-`0.2` once there's real traffic, to control APM ingestion volume/cost.
- Confirm it's live by triggering a deliberate error against the deployed app and checking it shows up in the Sentry issue stream within a minute or two.
- Consider adding a frontend error-tracking setup too (e.g. `@sentry/nextjs`) — the current wiring only covers the backend.

### 5. Postgres backup cron

- Fly Postgres does not enable automated backups by default on all plans — verify what your `fly postgres create` plan includes (`fly postgres list`, `fly postgres db list -a gtm-engine-db`).
- If automated backups aren't included/sufficient, schedule your own logical backups, e.g. a daily Fly Machine (or GitHub Actions cron, or any host with network access to the DB) running:
  ```
  pg_dump "$DATABASE_URL" | gzip > backup-$(date +%F).sql.gz
  ```
  uploaded immediately after to durable storage (Tigris/S3 bucket, distinct from the app's asset bucket) with a retention policy (e.g. keep daily for 14 days, weekly for 3 months).
- Test the restore path at least once before relying on it (`gunzip -c backup-*.sql.gz | psql "$DATABASE_URL"` against a scratch database) — an untested backup is not a backup.
- Set a calendar reminder to re-test restores periodically (e.g. quarterly), since silent backup failures are easy to miss otherwise.
