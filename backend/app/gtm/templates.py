"""Workspace templates: applied at creation time to seed a new workspace with
sane defaults (schedule config + starter content prompts + a campaign skeleton).
One place, consumed only by workspace_service.create_workspace."""

WORKSPACE_TEMPLATES = {
    "saas_product": {
        "label": "SaaS Product",
        "schedule_defaults": {"platform": "linkedin", "posts_per_week": 3, "window_start": "09:00", "window_end": "17:00"},
        "starter_prompts": [
            {"title": "Why we built this", "prompt": "Origin story and the problem we solve", "kind": "short_video"},
            {"title": "Feature walkthrough", "prompt": "Quick demo of the core workflow", "kind": "short_video"},
            {"title": "Customer win", "prompt": "A before/after story from an early customer", "kind": "clip"},
        ],
        "campaign_skeleton": {
            "name": "Founder-led outbound",
            "goal": "book demos",
            "email_subject_template": "Quick question, {name}",
            "email_body_template": "Hi {name},\n\nNoticed {company} might benefit from this — worth a quick look?\n\nBest,",
        },
    },
    "client_smb": {
        "label": "Client / SMB",
        "schedule_defaults": {"platform": "instagram", "posts_per_week": 4, "window_start": "08:00", "window_end": "18:00"},
        "starter_prompts": [
            {"title": "Meet the team", "prompt": "Introduce the business and who's behind it", "kind": "short_video"},
            {"title": "Customer testimonial", "prompt": "Highlight a happy local customer", "kind": "clip"},
            {"title": "Behind the scenes", "prompt": "Show the day-to-day of the business", "kind": "image_post"},
        ],
        "campaign_skeleton": {
            "name": "Local outreach",
            "goal": "book consultations",
            "email_subject_template": "Helping {company} grow",
            "email_body_template": "Hi {name},\n\nWe help businesses like {company} get found locally. Open to a chat?\n\nBest,",
        },
    },
    "newsletter": {
        "label": "Newsletter",
        "schedule_defaults": {"platform": "manual", "posts_per_week": 1, "window_start": "07:00", "window_end": "09:00"},
        "starter_prompts": [
            {"title": "This week's roundup", "prompt": "Summarize the top 3 stories in the niche this week", "kind": "image_post"},
            {"title": "Deep dive", "prompt": "One concept explained in depth for subscribers", "kind": "short_video"},
            {"title": "Reader Q&A", "prompt": "Answer a common reader question", "kind": "clip"},
        ],
        "campaign_skeleton": {
            "name": "Subscriber growth",
            "goal": "grow subscriber list",
            "email_subject_template": "{name}, thought you'd like this",
            "email_body_template": "Hi {name},\n\nWe write a weekly newsletter on this space — think {company} would enjoy it.\n\nBest,",
        },
    },
}


def get_template(key: str | None) -> dict | None:
    if not key:
        return None
    return WORKSPACE_TEMPLATES.get(key)
