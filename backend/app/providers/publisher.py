import datetime as dt

from ..config import settings
from ..db import SessionLocal
from ..models import Asset, SocialAccount

try:
    from google.oauth2.credentials import Credentials
    from google.auth.transport.requests import Request as GoogleRequest
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload
except ImportError:
    Credentials = None
    GoogleRequest = None
    build = None
    MediaFileUpload = None


class NotConfigured(Exception):
    pass


class ManualPublisher:
    name = "manual"

    def publish(self, content_item) -> str:
        raise NotConfigured(
            "Manual publisher requires the user to paste the platform URL via "
            "POST /content/{id}/mark-published after posting manually."
        )


class YouTubePublisher:
    name = "youtube"

    def publish(self, content_item) -> str:
        if build is None or Credentials is None:
            raise NotConfigured("YouTube libraries are not installed. Connect an account in Settings.")

        db = SessionLocal()
        try:
            account = (
                db.query(SocialAccount)
                .filter(
                    SocialAccount.workspace_id == content_item.workspace_id,
                    SocialAccount.platform == "youtube",
                    SocialAccount.status == "connected",
                )
                .first()
            )
            if account is None:
                raise NotConfigured("YouTube OAuth is not configured yet. Connect an account in Settings.")

            self._refresh_if_needed(db, account)

            asset = db.get(Asset, content_item.asset_id) if content_item.asset_id else None
            if asset is None:
                raise NotConfigured("No rendered asset available to publish yet.")

            video_path = _local_path(asset)
            if video_path is None:
                raise NotConfigured("Rendered asset is not available on local storage for upload.")

            creds = Credentials(
                token=account.oauth_token,
                refresh_token=account.refresh_token,
                token_uri="https://oauth2.googleapis.com/token",
                client_id=settings.GOOGLE_CLIENT_ID,
                client_secret=settings.GOOGLE_CLIENT_SECRET,
            )
            youtube = build("youtube", "v3", credentials=creds)
            body = {
                "snippet": {
                    "title": content_item.title,
                    "description": content_item.script or content_item.prompt or "",
                },
                "status": {"privacyStatus": "unlisted"},
            }
            media = MediaFileUpload(video_path, chunksize=-1, resumable=True)
            request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)
            response = None
            while response is None:
                _, response = request.next_chunk()
            video_id = response["id"]
            return f"https://www.youtube.com/watch?v={video_id}"
        finally:
            db.close()

    def _refresh_if_needed(self, db, account: SocialAccount) -> None:
        if account.token_expires_at is None or account.token_expires_at > dt.datetime.utcnow():
            return
        if not account.refresh_token or GoogleRequest is None:
            raise NotConfigured("YouTube token expired and no refresh token is available.")
        creds = Credentials(
            token=account.oauth_token,
            refresh_token=account.refresh_token,
            token_uri="https://oauth2.googleapis.com/token",
            client_id=settings.GOOGLE_CLIENT_ID,
            client_secret=settings.GOOGLE_CLIENT_SECRET,
        )
        creds.refresh(GoogleRequest())
        account.oauth_token = creds.token
        if creds.expiry:
            account.token_expires_at = creds.expiry
        db.commit()


def _local_path(asset: Asset) -> str | None:
    from ..storage import storage

    if asset.storage_backend == "local" and hasattr(storage, "full_path"):
        return storage.full_path(asset.storage_key)
    return None


class TikTokPublisher:
    name = "tiktok"

    def publish(self, content_item) -> str:
        raise NotConfigured("TikTok OAuth is not configured yet. Connect an account in Settings.")


class MetaPublisher:
    name = "meta"

    def publish(self, content_item) -> str:
        raise NotConfigured("Meta OAuth is not configured yet. Connect an account in Settings.")


PUBLISHERS = {
    "manual": ManualPublisher(),
    "youtube": YouTubePublisher(),
    "tiktok": TikTokPublisher(),
    "meta": MetaPublisher(),
}


def get_publisher(platform: str | None):
    return PUBLISHERS.get(platform or "manual", PUBLISHERS["manual"])
