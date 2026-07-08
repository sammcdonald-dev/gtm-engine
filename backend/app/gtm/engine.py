from ..providers.llm import llm_provider
from .playbooks import select_playbooks


def build_plan(inputs: dict) -> dict:
    playbooks = select_playbooks(
        business_model=inputs.get("business_model", "b2b_saas"),
        stage=inputs.get("stage"),
        budget_band=inputs.get("budget_band"),
    )
    return llm_provider.tailor_gtm_plan(inputs, playbooks)


def build_90_day_plan(inputs: dict) -> dict:
    """Extends the base GTM plan into a 90-day week-by-week plan for the public
    /public/gtm-audit lead magnet. Reuses playbook selection + LLM tailoring,
    then lays out 13 weeks of themed actions drawn from the selected playbooks'
    first_steps, cycling so every week has content. Every action that maps to a
    product feature carries a `cta` field pointing to /register?from=audit."""
    base = build_plan(inputs)
    playbooks = base["proven_strategies"] + base["experimental_strategies"]

    quick_wins = base.get("week_1_actions", [])[:5]
    channel_sequence = sorted({ch for p in playbooks for ch in p.get("channels", [])})

    weeks = []
    step_pool = [(p["name"], step) for p in playbooks for step in p.get("first_steps", [])]
    if not step_pool:
        step_pool = [("General", "Review positioning and messaging")]

    themes = [
        "Foundations & positioning", "Content engine kickoff", "Outbound warm-up", "Channel expansion",
        "Double down on signal", "Conversion optimization", "Partnerships & community", "Paid experiments",
        "Retention & referral", "Scale what's working", "Audience compounding", "Mid-quarter review",
        "Push to 90-day goal",
    ]
    for week_num in range(1, 14):
        theme = themes[(week_num - 1) % len(themes)]
        actions = []
        for i in range(3):
            idx = ((week_num - 1) * 3 + i) % len(step_pool)
            playbook_name, step = step_pool[idx]
            is_content_action = week_num % 2 == 1 and i == 0
            action = {
                "action": step,
                "playbook": playbook_name,
                "cta": "Start this content pipeline" if is_content_action else None,
                "cta_link": "/register?from=audit" if is_content_action else None,
            }
            actions.append(action)
        weeks.append({"week": week_num, "theme": theme, "actions": actions})

    return {
        "positioning": base["positioning"],
        "quick_wins": quick_wins,
        "channel_sequence": channel_sequence,
        "weeks": weeks,
        "kpis": base.get("kpis", []),
    }
