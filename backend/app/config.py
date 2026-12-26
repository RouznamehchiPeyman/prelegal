"""Settings, overridable with PRELEGAL_* environment variables."""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    """Where the database and the built frontend live."""

    model_config = SettingsConfigDict(env_prefix="PRELEGAL_")

    db_path: Path = BACKEND_DIR / "data" / "prelegal.db"
    static_dir: Path = BACKEND_DIR.parent / "frontend" / "out"
