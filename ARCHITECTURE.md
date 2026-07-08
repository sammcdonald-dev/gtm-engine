# GTM Engine — Architecture Spec (MVP)

SaaS for go-to-market execution: AI content pipeline (video/clips), automated B2B outreach, and GTM strategy recommendations. Patterns adapted from MoneyPrinterV2 (reference only at `../outputs/mpv2-ref` — AGPL, DO NOT copy code; write original implementations).

## Stack
- `backend/` — FastAPI (Python 3.11+), SQLAlchemy 2.x, SQLite via `DATABASE_URL` (default `sqlite:///./gtm.db`, Postgres-ready), JWT auth (pyjwt + passlib[bcrypt]), APScheduler (in-process) for scheduled publishing + reply polling.
- `frontend/` — Next.js 14 App Router, TypeScript, Tailwind. API base from `NEXT_PUBLIC_API_URL` (default http://localhost:8000). JWT stored in localStorage, sent as `Authorization: Bearer`.
- Storage: local `backend/storage/` by default; Tigris S3 adapter activates when `AWS_ENDPOINT_URL_S3` + creds set (boto3). Storage is TEMPORARY — after publishing, keep only the platform URL and delete/expire the temp object.

## Provider pattern (critical)
Every external capability sits behind an interface with a **mock fallback** so the app fully runs with zero keys:
- `LLMProvider`: anthropic (ANTHROPIC_API_KEY) → openai (OPENAI_API_KEY) → MockLLM (deterministic templated output).
- `TTSProvider`: gTTS if importable/network → MockTTS (generates silent wav of correct duration).
- `VideoAssembler`: moviepy — assembles clips from generated/uploaded images + audio + caption overlays; can also repurpose an uploaded video asset (trim, caption, resize 9:16). If moviepy/ffmpeg missing → MockAssembler writes placeholder .mp4.
- `Publisher` interface `publish(content_item) -> platform_url`: implement `manual` (marks published, user pastes URL), plus `youtube`/`tiktok`/`meta` stubs raising NotConfigured with clear message. Design so OAuth publishers slot in later.
- `EmailProvider`: SMTP/IMAP via env (SMTP_HOST/PORT/USER/PASS, IMAP_HOST) → MockEmail (records sends in DB with status `simulated`, fake replies disabled).

## DB models (SQLAlchemy)
- **User**: id, email (unique), password_hash, name, created_at.
- **SocialAccount**: id, user_id FK, platform (enum: youtube|tiktok|meta|x|linkedin), handle, oauth_token, refresh_token, token_expires_at, status. (Tokens nullable — future OAuth.)
- **Asset**: id, user_id, kind (image|video|audio), filename, storage_key, storage_backend (local|s3), url, created_at, expires_at.
- **ContentItem**: id, user_id, title, prompt, kind (short_video|clip|image_post), status (draft|generating|ready_for_review|approved|scheduled|publishing|published|failed|rejected), script (text), asset_id (output video), source_asset_ids (JSON — user-supplied assets for repurposing), platform, social_account_id, scheduled_at, published_at, platform_url, error, created_at.
- **ScheduleConfig**: id, user_id, platform, posts_per_week, allowed_days (JSON), window_start, window_end (times), jitter_minutes (randomization so cadence isn't robotic), require_approval (bool, default true).
- **Campaign**: id, user_id, name, goal, email_subject_template, email_body_template, status (draft|active|paused|done), created_at.
- **Contact**: id, campaign_id, name, company, email, website, status (pending|sent|bounced|replied|interested|not_interested|unsubscribed), notes.
- **OutreachMessage**: id, campaign_id, contact_id, direction (outbound|inbound), subject, body, status (queued|sent|simulated|failed|received), classification (nullable: interested|not_interested|auto_reply|other), sent_at.
- **GTMPlan**: id, user_id, business_name, business_model, industry, target_market, stage, budget_band, inputs (JSON), plan (JSON — see GTM engine), created_at.

## API contract (all JSON; auth required except /auth/*)
```
POST /auth/register {email,password,name} -> {token,user}
POST /auth/login {email,password} -> {token,user}
GET  /me -> user

POST /assets (multipart file) -> Asset
GET  /assets -> [Asset]

POST /content {title,prompt,kind,platform,source_asset_ids?} -> ContentItem (kicks off async generation → ready_for_review)
GET  /content?status= -> [ContentItem]
GET  /content/{id} -> ContentItem (includes script + preview url)
POST /content/{id}/approve {scheduled_at?} -> item (schedules per ScheduleConfig w/ jitter if no explicit time)
POST /content/{id}/reject {reason?} -> item
POST /content/{id}/regenerate {prompt?} -> item
POST /content/{id}/mark-published {platform_url} -> item (manual publisher)
GET/PUT /schedule-config -> ScheduleConfig

POST /campaigns {name,goal,email_subject_template,email_body_template} -> Campaign
GET  /campaigns -> [Campaign]; GET /campaigns/{id} -> detail + stats {sent,replies,interested}
POST /campaigns/{id}/contacts (JSON array or CSV multipart) -> count
POST /campaigns/{id}/send {limit?} -> {queued} (LLM personalizes per contact; MockEmail => simulated)
GET  /campaigns/{id}/report -> {stats, messages, classified_replies}

POST /gtm/plans {business_name,business_model,industry,target_market,stage,budget_band,extra_context?} -> GTMPlan
GET  /gtm/plans -> [GTMPlan]; GET /gtm/plans/{id}
```
Async generation: FastAPI BackgroundTasks updates ContentItem status; frontend polls GET /content/{id}.

## GTM strategy engine
`backend/app/gtm/playbooks.py`: static library of ~12 playbooks tagged by business_model (b2b_saas|b2c|marketplace|service), stage, budget — each {name, category: proven|experimental, description, channels, first_steps, kpis}. Engine selects matches by tags, then LLMProvider tailors them into a plan JSON: {positioning, icp, messaging_pillars, proven_strategies[], experimental_strategies[], week_1_actions[], kpis[]}. MockLLM returns the selected playbooks with templated tailoring so it works keyless.

## Scheduler behavior
APScheduler job every minute: pick approved items with scheduled_at <= now → publish via platform Publisher (or leave in `approved` w/ instructions if only manual available). Reply-poll job every 5 min when IMAP configured: fetch replies, match to contacts by email, store OutreachMessage(inbound), classify via LLM, update contact status.
Human-in-loop: nothing auto-publishes unless status=approved; ScheduleConfig.jitter_minutes randomizes exact post time.

## Frontend pages
`/login`, `/register`, `/dashboard` (counts: content by status, campaign stats, latest plan), `/content` (queue grouped by status; approve/reject/regenerate; create wizard: prompt + optional asset picker + platform), `/content/[id]` (script, video preview via /content/{id} url, actions), `/assets` (upload/list), `/outreach` (campaign list/create, contact import, send, report with reply classifications), `/gtm` (intake form → rendered plan; plan history), `/settings` (schedule config, connected accounts placeholder, env/provider status from GET /health/providers).
Style: dark, modern SaaS (the app markets SaaS products — look the part). No component library; Tailwind only.

## Conventions
- Backend package layout: `app/main.py`, `app/db.py`, `app/models.py`, `app/schemas.py`, `app/auth.py`, `app/deps.py`, routers in `app/routers/`, providers in `app/providers/`, `app/gtm/`, `app/scheduler.py`, `app/storage.py`. `create_all` on startup (no alembic). Seed nothing.
- `backend/.env.example` listing every env var above. `backend/requirements.txt` minimal; moviepy/gTTS optional-import guarded.
- CORS open to localhost:3000.
- Root `README.md`: quickstart (two terminals), env setup, mock-mode explanation, roadmap (OAuth publishers, Tigris lifecycle, billing).
