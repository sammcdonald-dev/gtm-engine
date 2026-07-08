from fastapi import APIRouter

from ..providers.email import email_provider
from ..providers.llm import llm_provider
from ..providers.tts import tts_provider
from ..providers.video import video_assembler
from ..storage import storage

router = APIRouter(tags=["health"])


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/health/providers")
def provider_status():
    return {
        "llm": {"provider": llm_provider.name, "configured": llm_provider.name != "mock"},
        "tts": {"provider": tts_provider.name, "configured": tts_provider.name != "mock"},
        "video": {"provider": video_assembler.name, "configured": video_assembler.name != "mock"},
        "email": {"provider": email_provider.name, "configured": email_provider.name != "mock"},
        "storage": {"provider": storage.backend, "configured": storage.backend != "local"},
    }
