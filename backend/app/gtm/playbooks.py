PLAYBOOKS = [
    {
        "name": "Content-led SEO",
        "category": "proven",
        "description": "Publish targeted educational content to capture organic search demand.",
        "channels": ["blog", "seo"],
        "first_steps": ["Keyword research for top 10 buyer questions", "Publish 2 cornerstone articles"],
        "kpis": ["organic sessions", "keyword rankings"],
        "tags": {"business_model": ["b2b_saas", "service"], "stage": ["seed", "growth"], "budget": ["low", "medium", "high"]},
    },
    {
        "name": "Cold email outbound",
        "category": "proven",
        "description": "Targeted, personalized cold email sequences to ICP contacts.",
        "channels": ["email"],
        "first_steps": ["Build ICP list of 200 contacts", "Draft 3-email sequence", "Send 20/day"],
        "kpis": ["reply rate", "meetings booked"],
        "tags": {"business_model": ["b2b_saas", "service"], "stage": ["seed", "growth", "mature"], "budget": ["low", "medium"]},
    },
    {
        "name": "Product-led growth free trial",
        "category": "proven",
        "description": "Let users experience value before paying via self-serve trial.",
        "channels": ["product", "website"],
        "first_steps": ["Remove signup friction", "Instrument activation funnel"],
        "kpis": ["trial signups", "activation rate", "trial-to-paid"],
        "tags": {"business_model": ["b2b_saas"], "stage": ["seed", "growth"], "budget": ["low", "medium", "high"]},
    },
    {
        "name": "Short-form video (TikTok/Reels/Shorts)",
        "category": "proven",
        "description": "Daily short-form video for top-of-funnel brand and demand.",
        "channels": ["tiktok", "instagram", "youtube_shorts"],
        "first_steps": ["Define 3 content pillars", "Post daily for 2 weeks", "Double down on best performer"],
        "kpis": ["views", "follower growth", "click-through rate"],
        "tags": {"business_model": ["b2c", "marketplace", "b2b_saas"], "stage": ["seed", "growth"], "budget": ["low", "medium"]},
    },
    {
        "name": "Paid search (Google Ads)",
        "category": "proven",
        "description": "Capture high-intent search traffic with targeted ad campaigns.",
        "channels": ["paid_search"],
        "first_steps": ["Build 10 high-intent keyword ad groups", "Launch $50/day test budget"],
        "kpis": ["CPA", "conversion rate", "ROAS"],
        "tags": {"business_model": ["b2b_saas", "b2c", "marketplace"], "stage": ["growth", "mature"], "budget": ["medium", "high"]},
    },
    {
        "name": "Paid social (Meta/LinkedIn Ads)",
        "category": "proven",
        "description": "Targeted paid acquisition on social platforms.",
        "channels": ["meta_ads", "linkedin_ads"],
        "first_steps": ["Build lookalike audiences", "Launch 3 creative variants", "A/B test weekly"],
        "kpis": ["CPA", "CTR", "ROAS"],
        "tags": {"business_model": ["b2c", "marketplace", "b2b_saas"], "stage": ["growth", "mature"], "budget": ["medium", "high"]},
    },
    {
        "name": "Referral / affiliate program",
        "category": "proven",
        "description": "Incentivize existing customers/partners to refer new business.",
        "channels": ["referral"],
        "first_steps": ["Design referral incentive", "Launch to top 20% customers"],
        "kpis": ["referral signups", "referral revenue"],
        "tags": {"business_model": ["b2c", "marketplace", "b2b_saas"], "stage": ["growth", "mature"], "budget": ["low", "medium"]},
    },
    {
        "name": "Marketplace two-sided seeding",
        "category": "proven",
        "description": "Manually recruit supply and demand sides before automating growth.",
        "channels": ["direct_sales", "community"],
        "first_steps": ["Hand-recruit 50 supply-side users", "Concierge-match first demand-side users"],
        "kpis": ["liquidity", "match rate"],
        "tags": {"business_model": ["marketplace"], "stage": ["seed"], "budget": ["low", "medium"]},
    },
    {
        "name": "Community-led growth",
        "category": "experimental",
        "description": "Build an owned community (Discord/Slack) to drive engagement and word of mouth.",
        "channels": ["community"],
        "first_steps": ["Launch private community", "Host weekly AMA"],
        "kpis": ["active members", "community-sourced signups"],
        "tags": {"business_model": ["b2b_saas", "b2c"], "stage": ["seed", "growth"], "budget": ["low"]},
    },
    {
        "name": "Founder-led thought leadership (LinkedIn/X)",
        "category": "experimental",
        "description": "Founder builds personal audience to drive top-of-funnel trust.",
        "channels": ["linkedin", "x"],
        "first_steps": ["Post 5x/week for 30 days", "Engage with 20 target accounts daily"],
        "kpis": ["followers", "inbound DMs"],
        "tags": {"business_model": ["b2b_saas", "service"], "stage": ["seed", "growth"], "budget": ["low"]},
    },
    {
        "name": "AI-generated UGC-style ads",
        "category": "experimental",
        "description": "Use AI-generated avatars/voices to produce testimonial-style ad creative at scale.",
        "channels": ["tiktok", "meta_ads"],
        "first_steps": ["Generate 10 AI UGC variants", "Test against control creative"],
        "kpis": ["CTR", "CPA"],
        "tags": {"business_model": ["b2c", "marketplace"], "stage": ["seed", "growth"], "budget": ["low", "medium"]},
    },
    {
        "name": "Strategic partnerships / co-marketing",
        "category": "experimental",
        "description": "Partner with complementary businesses to cross-promote to shared audiences.",
        "channels": ["partnerships"],
        "first_steps": ["Identify 10 potential partners", "Pitch co-marketing webinar or bundle"],
        "kpis": ["partner-sourced leads", "partnerships signed"],
        "tags": {"business_model": ["b2b_saas", "service", "marketplace"], "stage": ["growth", "mature"], "budget": ["low", "medium"]},
    },
]


def select_playbooks(business_model: str, stage: str | None, budget_band: str | None, limit: int = 6) -> list[dict]:
    stage = stage or "seed"
    budget_band = budget_band or "low"

    def score(pb):
        tags = pb["tags"]
        s = 0
        if business_model in tags["business_model"]:
            s += 3
        if stage in tags["stage"]:
            s += 2
        if budget_band in tags["budget"]:
            s += 1
        return s

    ranked = sorted(PLAYBOOKS, key=score, reverse=True)
    selected = [pb for pb in ranked if score(pb) > 0][:limit]
    if not selected:
        selected = ranked[:limit]
    return selected
