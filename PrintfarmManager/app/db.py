from datetime import datetime, timezone

from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool
from pydantic_settings import BaseSettings, SettingsConfigDict


# ---------- settings (reads DATABASE_URL from the environment or .env) ----------
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str
    upload_dir: str = "uploads"


settings = Settings()


# ---------- database pool ----------
pool = AsyncConnectionPool(
    settings.database_url,
    open=False,
    kwargs={"row_factory": dict_row},
)


def utc_now() -> datetime:
    # TIMESTAMP columns have no time zone, so they always hold UTC
    return datetime.now(timezone.utc).replace(tzinfo=None)
