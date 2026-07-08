import datetime as dt
import os
import random

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..db import SessionLocal
from ..models import Asset, ContentComment, ContentItem, Organization, ScheduleConfig, User, Workspace
from ..plans import enforce_limit
from ..providers.llm import llm_provider
from ..providers.tts import tts_provider
from ..providers.video import video_assembler
from ..schemas import CommentOut, ContentCreateIn, ContentOut, PublishKitOut
from ..services.org_service import count_generations_this_month
from ..storage import storage


def to_out(item: ContentItem) -> ContentOut:
    return ContentOut.model_validate(item)


def create_content(
    db: Session, org: Organization, workspace: Workspace, user: User, payload: ContentCreateIn, background_tasks
) -> ContentOut:
    owner = db.get(User, org.owner_id)
    owner_verified = owner is not None and owner.verified_at is not None
    enforce_limit(org, "generations_per_month", count_generations_this_month(db, org), owner_verified)

    item = ContentItem(
        workspace_id=workspace.id,
        user_id=user.id,
        title=payload.title,
        prompt=payload.prompt,
        kind=payload.kind,
        platform=payload.platform,
        source_asset_ids=payload.source_asset_ids or [],
        status="draft",
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    background_tasks.add_task(generate_content, item.id)
    return to_out(item)


def list_content(db: Session, workspace: Workspace, status: str | None) -> list[ContentOut]:
    q = db.query(ContentItem).filter(ContentItem.workspace_id == workspace.id)
    if status:
        q = q.filter(ContentItem.status == status)
    items = q.order_by(ContentItem.created_at.desc()).all()
    return [to_out(i) for i in items]


def get_content(db: Session, workspace: Workspace, item_id: int) -> ContentOut:
    item = get_owned_item(db, workspace, item_id)
    out = to_out(item)
    if item.asset_id:
        asset = db.get(Asset, item.asset_id)
        if asset:
            out.asset_url = asset.url
    return out


def get_owned_item(db: Session, workspace: Workspace, item_id: int) -> ContentItem:
    item = db.get(ContentItem, item_id)
    if item is None or item.workspace_id != workspace.id:
        raise HTTPException(status_code=404, detail="Content item not found")
    return item


def approve_content(db: Session, workspace: Workspace, item_id: int, scheduled_at: dt.datetime | None) -> ContentOut:
    item = get_owned_item(db, workspace, item_id)
    if item.status not in ("ready_for_review", "rejected"):
        raise HTTPException(status_code=400, detail=f"Cannot approve item in status {item.status}")
    item.scheduled_at = scheduled_at or _compute_scheduled_at(db, workspace)
    item.status = "scheduled"

    org = db.get(Organization, workspace.org_id)
    if org is not None and org.activated_at is None:
        org.activated_at = dt.datetime.utcnow()

    db.commit()
    db.refresh(item)
    return to_out(item)


def reject_content(db: Session, workspace: Workspace, item_id: int, reason: str | None) -> ContentOut:
    item = get_owned_item(db, workspace, item_id)
    item.status = "rejected"
    item.error = reason
    db.commit()
    db.refresh(item)
    return to_out(item)


def add_comment(db: Session, workspace: Workspace, item_id: int, author_kind: str, author_name: str | None, body: str) -> CommentOut:
    """Reused by both agency (author_kind='agency') and portal (author_kind='client') routes."""
    item = get_owned_item(db, workspace, item_id)
    comment = ContentComment(content_item_id=item.id, author_kind=author_kind, author_name=author_name, body=body)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return CommentOut.model_validate(comment)


def list_comments(db: Session, workspace: Workspace, item_id: int) -> list[CommentOut]:
    item = get_owned_item(db, workspace, item_id)
    comments = (
        db.query(ContentComment)
        .filter(ContentComment.content_item_id == item.id)
        .order_by(ContentComment.created_at.asc())
        .all()
    )
    return [CommentOut.model_validate(c) for c in comments]


def get_publish_kit(db: Session, workspace: Workspace, item_id: int) -> PublishKitOut:
    item = get_owned_item(db, workspace, item_id)
    video_url = None
    if item.asset_id:
        asset = db.get(Asset, item.asset_id)
        if asset:
            video_url = asset.url
    caption = item.title
    hashtags = [f"#{w.strip('.,!?').lower()}" for w in (item.title or "").split() if len(w) > 3][:5]
    checklist = [
        "Upload video",
        "Paste caption",
        "Add hashtags",
        "Publish",
        "Copy the live URL back via mark-published",
    ]
    return PublishKitOut(video_url=video_url, caption=caption, hashtags=hashtags, checklist=checklist)


def regenerate_content(db: Session, workspace: Workspace, item_id: int, prompt: str | None, background_tasks) -> ContentOut:
    item = get_owned_item(db, workspace, item_id)
    if prompt:
        item.prompt = prompt
    item.status = "draft"
    item.error = None
    db.commit()
    background_tasks.add_task(generate_content, item.id, prompt)
    db.refresh(item)
    return to_out(item)


def mark_published(db: Session, workspace: Workspace, item_id: int, platform_url: str) -> ContentOut:
    item = get_owned_item(db, workspace, item_id)
    item.platform_url = platform_url
    item.status = "published"
    item.published_at = dt.datetime.utcnow()
    db.commit()
    db.refresh(item)
    return to_out(item)


def _compute_scheduled_at(db: Session, workspace: Workspace) -> dt.datetime:
    cfg = db.query(ScheduleConfig).filter(ScheduleConfig.workspace_id == workspace.id).first()
    base = dt.datetime.utcnow() + dt.timedelta(minutes=1)
    jitter = cfg.jitter_minutes if cfg else 30
    return base + dt.timedelta(minutes=random.randint(0, max(jitter, 0)))


def _local_asset_path(asset: Asset) -> str | None:
    if asset.storage_backend == "local" and hasattr(storage, "full_path"):
        return storage.full_path(asset.storage_key)
    return None


# Rough $/1K-token rate used to estimate generation cost. No billing precision
# needed here — trend over time matters more than exact dollars. Real
# providers (AnthropicLLM etc.) don't report token counts back through the
# current interface, so we estimate from script length either way; this one
# constant is the single place to tune if a provider adds real usage data.
COST_PER_1K_TOKENS = 0.003


def _estimate_cost(script: str) -> float:
    approx_tokens = max(len(script or "") // 4, 1)  # ~4 chars/token, rough
    return round((approx_tokens / 1000) * COST_PER_1K_TOKENS, 6)


def generate_content(item_id: int, prompt_override: str | None = None):
    """Runs in a BackgroundTask; owns its own DB session."""
    db = SessionLocal()
    tmp_dir = "/tmp/gtm_gen"
    os.makedirs(tmp_dir, exist_ok=True)
    try:
        item = db.get(ContentItem, item_id)
        if item is None:
            return
        item.status = "generating"
        db.commit()
        try:
            prompt = prompt_override if prompt_override is not None else item.prompt
            script = llm_provider.generate_script(item.title, prompt or "", item.kind)
            item.script = script
            item.gen_cost_estimate = _estimate_cost(script)

            audio_path = os.path.join(tmp_dir, f"tts_{item.id}.wav")
            tts_provider.synthesize(script, audio_path)

            out_path = os.path.join(tmp_dir, f"content_{item.id}.mp4")

            source_paths = []
            if item.source_asset_ids:
                for aid in item.source_asset_ids:
                    asset = db.get(Asset, aid)
                    if asset:
                        path = _local_asset_path(asset)
                        if path:
                            source_paths.append(path)

            if source_paths and item.kind == "clip":
                video_assembler.repurpose(source_paths[0], script, out_path)
            else:
                video_assembler.assemble(script, source_paths, audio_path, out_path)

            key, url = storage.save_path(f"content_{item.id}.mp4", out_path)
            asset = Asset(
                workspace_id=item.workspace_id,
                user_id=item.user_id,
                kind="video" if item.kind != "image_post" else "image",
                filename=f"content_{item.id}.mp4",
                storage_key=key,
                storage_backend=storage.backend,
                url=url,
            )
            db.add(asset)
            db.commit()
            db.refresh(asset)

            item.asset_id = asset.id
            item.status = "ready_for_review"
            item.error = None
        except Exception as e:
            item.status = "failed"
            item.error = str(e)
        db.commit()
    finally:
        db.close()
