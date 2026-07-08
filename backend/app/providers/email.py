import datetime as dt
import smtplib
from email.mime.text import MIMEText

import jwt

from ..config import settings


def _unsubscribe_token(org_id: int, email: str) -> str:
    return jwt.encode({"org_id": org_id, "email": email}, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def _with_unsubscribe_footer(body: str, org_id: int | None, to_email: str | None) -> str:
    """Appends an unsubscribe footer. Lives in the provider layer so no send path can bypass it."""
    if org_id is None or to_email is None:
        return body
    token = _unsubscribe_token(org_id, to_email)
    link = f"{settings.FRONTEND_URL}/public/unsubscribe/{token}"
    return f"{body}\n\n---\nUnsubscribe: {link}"


class MockEmail:
    name = "mock"
    supports_replies = False

    def send(self, to_email: str, subject: str, body: str, org_id: int | None = None) -> dict:
        body = _with_unsubscribe_footer(body, org_id, to_email)
        return {"status": "simulated", "sent_at": dt.datetime.utcnow()}

    def fetch_replies(self) -> list[dict]:
        return []


class SMTPEmail:
    name = "smtp"
    supports_replies = bool(settings.IMAP_HOST)

    def send(self, to_email: str, subject: str, body: str, org_id: int | None = None) -> dict:
        body = _with_unsubscribe_footer(body, org_id, to_email)
        try:
            msg = MIMEText(body)
            msg["Subject"] = subject
            msg["From"] = settings.SMTP_USER
            msg["To"] = to_email
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASS)
                server.sendmail(settings.SMTP_USER, [to_email], msg.as_string())
            return {"status": "sent", "sent_at": dt.datetime.utcnow()}
        except Exception as e:
            return {"status": "failed", "sent_at": dt.datetime.utcnow(), "error": str(e)}

    def fetch_replies(self) -> list[dict]:
        if not settings.IMAP_HOST:
            return []
        try:
            import imaplib
            import email as email_lib

            replies = []
            conn = imaplib.IMAP4_SSL(settings.IMAP_HOST)
            conn.login(settings.IMAP_USER, settings.IMAP_PASS)
            conn.select("INBOX")
            status, data = conn.search(None, "UNSEEN")
            for num in data[0].split():
                _, msg_data = conn.fetch(num, "(RFC822)")
                msg = email_lib.message_from_bytes(msg_data[0][1])
                from_addr = email_lib.utils.parseaddr(msg.get("From"))[1]
                body = ""
                if msg.is_multipart():
                    for part in msg.walk():
                        if part.get_content_type() == "text/plain":
                            body = part.get_payload(decode=True).decode(errors="ignore")
                            break
                else:
                    body = msg.get_payload(decode=True).decode(errors="ignore")
                replies.append({"from": from_addr, "subject": msg.get("Subject"), "body": body})
            conn.logout()
            return replies
        except Exception:
            return []


def get_email_provider():
    if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASS:
        return SMTPEmail()
    return MockEmail()


email_provider = get_email_provider()
