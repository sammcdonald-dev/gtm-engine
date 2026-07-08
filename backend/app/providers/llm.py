import json
import re

from ..config import settings

try:
    import anthropic
except ImportError:
    anthropic = None

try:
    import openai
except ImportError:
    openai = None


class MockLLM:
    name = "mock"

    def complete(self, prompt: str, system: str | None = None, max_tokens: int = 800) -> str:
        return f"[mock output based on prompt: {prompt[:120].strip()}...]"

    def generate_script(self, title: str, prompt: str, kind: str) -> str:
        hook = f"Ever wondered how to nail {title.lower()}?"
        body = prompt or f"Here's a quick breakdown of {title}."
        cta = "Follow for more and try this today."
        return f"{hook}\n\n{body}\n\n{cta}"

    def personalize_email(self, subject_tpl: str, body_tpl: str, contact: dict) -> tuple[str, str]:
        def fill(tpl: str) -> str:
            out = tpl
            for k, v in contact.items():
                out = out.replace("{" + k + "}", str(v or ""))
            return out

        subject = fill(subject_tpl or "Quick question, {name}")
        body = fill(body_tpl or "Hi {name},\n\nThought this might help {company}.\n\nBest,")
        return subject, body

    def classify_reply(self, body: str) -> str:
        text = (body or "").lower()
        if any(w in text for w in ["not interested", "unsubscribe", "stop", "remove me"]):
            return "not_interested"
        if any(w in text for w in ["interested", "sounds good", "let's talk", "schedule", "call"]):
            return "interested"
        if "out of office" in text or "auto-reply" in text or "automatic reply" in text:
            return "auto_reply"
        return "other"

    def tailor_gtm_plan(self, inputs: dict, playbooks: list[dict]) -> dict:
        proven = [p for p in playbooks if p["category"] == "proven"]
        experimental = [p for p in playbooks if p["category"] == "experimental"]
        biz = inputs.get("business_name", "Your business")
        model = inputs.get("business_model", "b2b_saas")
        market = inputs.get("target_market", "your target market")
        return {
            "positioning": f"{biz} helps {market} achieve results faster with a focused {model.replace('_', ' ')} offering.",
            "icp": f"Primary buyer in {market}, budget band {inputs.get('budget_band', 'unspecified')}, stage {inputs.get('stage', 'unspecified')}.",
            "messaging_pillars": [
                "Speed to value",
                "Proof via case studies and data",
                "Low-friction onboarding",
            ],
            "proven_strategies": proven,
            "experimental_strategies": experimental,
            "week_1_actions": [s for p in playbooks for s in p.get("first_steps", [])][:7],
            "kpis": sorted({kpi for p in playbooks for kpi in p.get("kpis", [])}),
        }


class AnthropicLLM:
    name = "anthropic"

    def __init__(self, api_key: str):
        self.client = anthropic.Anthropic(api_key=api_key)

    def complete(self, prompt: str, system: str | None = None, max_tokens: int = 800) -> str:
        msg = self.client.messages.create(
            model="claude-3-5-sonnet-20241022",
            max_tokens=max_tokens,
            system=system or "",
            messages=[{"role": "user", "content": prompt}],
        )
        return "".join(b.text for b in msg.content if hasattr(b, "text"))

    def generate_script(self, title: str, prompt: str, kind: str) -> str:
        return self.complete(
            f"Write a short {kind} script for a video titled '{title}'. Context: {prompt}. "
            "Keep it under 150 words, punchy hook first line, end with a call to action."
        )

    def personalize_email(self, subject_tpl: str, body_tpl: str, contact: dict) -> tuple[str, str]:
        out = self.complete(
            f"Personalize this outreach email template for the contact below.\n"
            f"Subject template: {subject_tpl}\nBody template: {body_tpl}\nContact: {json.dumps(contact)}\n"
            "Return JSON: {\"subject\": ..., \"body\": ...}"
        )
        try:
            data = json.loads(re.search(r"\{.*\}", out, re.S).group())
            return data["subject"], data["body"]
        except Exception:
            return subject_tpl, body_tpl

    def classify_reply(self, body: str) -> str:
        out = self.complete(
            f"Classify this email reply as exactly one word from "
            f"[interested, not_interested, auto_reply, other]:\n\n{body}"
        ).strip().lower()
        for label in ["interested", "not_interested", "auto_reply", "other"]:
            if label in out:
                return label
        return "other"

    def tailor_gtm_plan(self, inputs: dict, playbooks: list[dict]) -> dict:
        out = self.complete(
            f"Build a GTM plan JSON with keys positioning, icp, messaging_pillars, "
            f"proven_strategies, experimental_strategies, week_1_actions, kpis. "
            f"Inputs: {json.dumps(inputs)}. Candidate playbooks: {json.dumps(playbooks)}."
        )
        try:
            return json.loads(re.search(r"\{.*\}", out, re.S).group())
        except Exception:
            return MockLLM().tailor_gtm_plan(inputs, playbooks)


def get_llm_provider():
    if settings.ANTHROPIC_API_KEY and anthropic is not None:
        try:
            return AnthropicLLM(settings.ANTHROPIC_API_KEY)
        except Exception:
            pass
    if settings.OPENAI_API_KEY and openai is not None:
        try:
            return MockLLM()  # openai path can be added later; falls back safely
        except Exception:
            pass
    return MockLLM()


llm_provider = get_llm_provider()
