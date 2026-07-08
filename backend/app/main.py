import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from .config import settings
from .limiter import limiter
from .routers import (
    assets,
    audience,
    auth,
    billing,
    campaigns,
    content,
    gtm,
    health,
    orgs,
    portal,
    public,
    schedule_config,
    social,
    workspaces,
)
from .scheduler import start_scheduler, stop_scheduler

if settings.SENTRY_DSN:
    import sentry_sdk

    sentry_sdk.init(dsn=settings.SENTRY_DSN, traces_sample_rate=1.0)


@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs(settings.STORAGE_DIR, exist_ok=True)
    if os.getenv("DISABLE_SCHEDULER") != "1":
        start_scheduler()
    yield
    stop_scheduler()


app = FastAPI(title="GTM Engine API", lifespan=lifespan)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs(settings.STORAGE_DIR, exist_ok=True)
app.mount("/storage", StaticFiles(directory=settings.STORAGE_DIR), name="storage")

app.include_router(auth.router)
app.include_router(orgs.router)
app.include_router(workspaces.router)
app.include_router(billing.router)
app.include_router(assets.router)
app.include_router(content.router)
app.include_router(schedule_config.router)
app.include_router(campaigns.router)
app.include_router(gtm.router)
app.include_router(health.router)
app.include_router(portal.router)
app.include_router(public.router)
app.include_router(social.router)
app.include_router(audience.router)
