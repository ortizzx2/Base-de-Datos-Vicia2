from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/vicia2"
    jwt_secret: str = "local-only-change-me-please-32-characters"
    jwt_ttl_minutes: int = 720
    plazo_cancelacion_horas: int = 2
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
