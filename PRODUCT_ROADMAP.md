# Product Roadmap — White-Label GTM Infrastructure + Portfolio Founders

## The vision in one line
One multi-workspace GTM engine sold two ways: white-label infrastructure for one-person AI agencies (they resell it to SMB clients), and a portfolio command center for founders/micro-PE operators running multiple products.

## Why one product serves both
Both segments need the identical primitive: **one account operating many isolated pipelines** (agency → client workspaces; portfolio founder → product workspaces). Everything else — branding, cross-promo, reporting — is a layer on that core. Build the primitive once.

---

## Stage 1 — Multi-Workspace Core + Production Hardening (3-5 weeks)
Goal: transform the single-user MVP into multi-tenant infrastructure and run your own portfolio on it. You are design partner #0 — each of your apps becomes a workspace.

### Dev work (refactor of existing codebase)
1. **Tenancy model** — new tables: `Organization` (id, name, owner_id, plan), `Workspace` (id, org_id, name, kind: client|product, branding JSON), `Membership` (user_id, org_id, role: owner|admin|member|client_viewer). Add `workspace_id` FK to ContentItem, Asset, Campaign, Contact, GTMPlan, ScheduleConfig, SocialAccount. All queries scoped by workspace; middleware resolves active workspace from header `X-Workspace-Id`.
2. **Postgres + Alembic** — swap default DATABASE_URL, add migrations (needed from here on; no more create_all).
3. **Per-workspace config** — provider keys (LLM, SMTP), sending domain, schedule config all move to workspace scope. Org-level defaults with workspace overrides.
4. **Frontend** — workspace switcher in sidebar; org-level dashboard aggregating all workspaces (content published, replies, interested leads per workspace); everything else already works per-workspace once API is scoped.
5. **Deploy** — Fly.io (backend + Postgres) + Tigris for temp assets + Vercel or Fly for frontend. Error alerting (Sentry free tier), rate limiting (slowapi), request logging.
6. **Billing skeleton** — Stripe Checkout + webhook → org.plan; gate workspace count and monthly generations by plan. Don't design pricing pages yet, just the enforcement plumbing.

### Exit criteria
Your own 3+ apps each running as workspaces in production, content going out on real schedules, one real outreach campaign per app, org dashboard showing it. This is simultaneously QA and your case study.

---

## Stage 2 — White-Label Layer + Agency Design Partners (4-6 weeks)
Goal: 3-5 solo AI-agency operators running real clients on it, paying or committed to pay.

### Dev work
1. **Branding engine** — per-org: logo, accent color, custom subdomain (agency.yourapp.com via wildcard cert; custom domain CNAME later), branded from-address for outreach and system emails. Frontend reads branding from org and themes itself — no per-tenant builds.
2. **Client approval portal (the killer feature)** — `client_viewer` role: magic-link login, sees ONLY their workspace's ready_for_review queue + published calendar + reports. Approve/reject/comment from phone. The agency generates; the client approves in a portal wearing the agency's brand. This is the workflow every solo agency currently fakes with Google Drive + WhatsApp.
3. **Real publishing** — YouTube OAuth publisher end-to-end (upload, status, URL back-reference); one more platform via API where feasible. Where platform APIs are closed, ship a "publish kit" flow (download + caption + checklist, mark-published) so the workflow never dead-ends.
4. **White-label reporting** — monthly per-workspace PDF/HTML report (content shipped, engagement inputs entered or pulled, outreach stats, reply classifications) with agency branding. Agencies live and die by the monthly client report; generating it automatically is retention.
5. **Deliverability guardrails** — per-workspace sending domain verification (SPF/DKIM check on setup), send-volume ramp caps, suppression list, mandatory unsubscribe footer, bounce handling. Non-negotiable: one agency burning client domains kills you by word of mouth.
6. **Pricing** — per-workspace pricing (e.g., $49/mo base + $19-29 per active client workspace). Agencies resell at $500-2000/mo per client; your fee is invisible to their margin.

### Design partner motion
Recruit from AI-automation-agency communities (Twitter/X, School/Skool groups, r/agency). Offer: free 3 months + direct Slack access to you, in exchange for weekly feedback. Track ONE metric: client approval rate on generated content per workspace. Below ~50%, fix generation quality before adding anything.

### Exit criteria
3+ agencies each with 2+ real client workspaces, content approved by real end-clients through the portal, first Stripe revenue.

---

## Stage 3 — Portfolio/Micro-PE Features + Narrow Launch (4-6 weeks)
Goal: productize the portfolio-operator story and launch publicly to both segments with your own portfolio as the case study.

### Dev work
1. **Cross-portfolio intelligence** — org dashboard v2: cost-per-published-asset, replies per campaign, interested-lead trend per workspace; simple week-over-week deltas. No fancy attribution — operators just need to see which product's GTM is working.
2. **Shared audience graph + cross-promo engine** — org-level Contact/Audience pool with source workspace; generate cross-promotion content ("users of App A ← promo for App B") and cross-sell outreach segments. Nobody else has this because nobody else assumes one owner, many products.
3. **90-Day GTM Audit (the micro-PE hook)** — intake: product URL, category, current channels, MRR band → generates a structured 90-day GTM plan (positioning, quick wins, channel sequence, week-by-week actions) using the existing playbook engine + LLM, delivered as a polished doc. Free/cheap standalone tool = lead magnet for acquisition operators evaluating or onboarding a purchase; the plan's execution steps map 1:1 onto your product's features ("start this content pipeline →" button).
4. **Onboarding for self-serve** — templates per workspace kind (SaaS product, local business client, newsletter), first-run wizard that gets one content item to ready_for_review within 10 minutes.
5. **Launch surface** — landing pages per segment (agencies / portfolio operators), your portfolio metrics as the live case study, Product Hunt + acquire.com community + micro-PE communities (X, Flippa/Acquire forums, SaaS acquisition podcasts as guest).

### Exit criteria
Self-serve signups converting without hand-holding; 10+ paying orgs; GTM Audit generating inbound leads on its own.

---

## Explicitly deferred (post-Stage 3)
TikTok/Meta OAuth publishing, custom domains (full), team seats beyond basics, native analytics integrations (GA4/Stripe metrics pull), affiliate program for agencies, SOC2-track security work, mobile app.

## Risks to watch
- **Generation quality is the product.** If client approval rate stalls under 50% in Stage 2, stop feature work and fix it — better prompts, better templates, human-editable drafts.
- **Deliverability liability.** You're giving sending tools to agencies; guardrails (Stage 2 #5) must ship before any real sends.
- **Platform API access.** YouTube is stable; TikTok/Meta APIs are restrictive — the "publish kit" fallback keeps the workflow honest instead of promising automation you can't deliver.
- **AGPL hygiene.** Keep mpv2-ref out of the repo; all shipped code stays original.
