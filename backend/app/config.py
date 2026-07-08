from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = "sqlite:///./gtm.db"
    JWT_SECRET: str = "dev-secret-change-me-please-in-production-32chars"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 24 * 7

    ANTHROPIC_API_KEY: str | None = None
    OPENAI_API_KEY: str | None = None

    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USER: str | None = None
    SMTP_PASS: str | None = None
    IMAP_HOST: str | None = None
    IMAP_USER: str | None = None
    IMAP_PASS: str | None = None

    STORAGE_DIR: str = "./storage"
    AWS_ENDPOINT_URL_S3: str | None = None
    AWS_ACCESS_KEY_ID: str | None = None
    AWS_SECRET_ACCESS_KEY: str | None = None
    AWS_REGION: str = "auto"
    BUCKET_NAME: str | None = None

    CORS_ORIGINS: str = "http://localhost:3000"
    FRONTEND_URL: str = "http://localhost:3000"

    STRIPE_SECRET_KEY: str | None = None
    STRIPE_WEBHOOK_SECRET: str | None = None
    STRIPE_PRICE_ID_STARTER: str | None = None
    STRIPE_PRICE_ID_AGENCY: str | None = None

    SENTRY_DSN: str | None = None

    GOOGLE_CLIENT_ID: str | None = None
    GOOGLE_CLIENT_SECRET: str | None = None
    OAUTH_REDIRECT_BASE: str | None = None

    PORTAL_JWT_EXPIRE_MINUTES: int = 60 * 24

    @property
    def STRIPE_PRICE_IDS(self) -> dict:
        return {"starter": self.STRIPE_PRICE_ID_STARTER, "agency": self.STRIPE_PRICE_ID_AGENCY}


settings = Settings()
