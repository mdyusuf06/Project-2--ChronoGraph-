"""Environment configuration for the ChronoGraph Temporal RAG backend.

Reads settings from environment variables or a local `.env` file without
hardcoding credentials or API keys in source code.
"""

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_REPO_ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"
_RAG_ROOT_ENV = Path(__file__).resolve().parents[1] / ".env"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=(str(_REPO_ROOT_ENV), str(_RAG_ROOT_ENV)),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "ChronoGraph RAG API"
    app_version: str = "0.1.0"
    app_env: str = "development"

    neo4j_uri: str = Field(default="bolt://localhost:7687", alias="NEO4J_URI")
    neo4j_user: str = Field(default="neo4j", alias="NEO4J_USER")
    neo4j_password: str = Field(default="", alias="NEO4J_PASSWORD")
    neo4j_database: str = Field(default="neo4j", alias="NEO4J_DATABASE")

    openai_api_key: str = Field(default="", alias="OPENAI_API_KEY")
    openai_model: str = Field(default="gpt-4o", alias="OPENAI_MODEL")

    cors_origins: list[str] = ["http://localhost:3000"]

    @property
    def is_neo4j_configured(self) -> bool:
        """Return True when non-empty Neo4j URI, user, and password are set."""
        return bool(self.neo4j_uri and self.neo4j_user and self.neo4j_password)

    @property
    def is_openai_configured(self) -> bool:
        """Return True when a non-placeholder OpenAI API key is configured."""
        return bool(
            self.openai_api_key
            and self.openai_api_key != "your_openai_api_key_here"
        )

    def safe_summary(self) -> dict[str, object]:
        """Return non-sensitive configuration metadata for diagnostics."""
        return {
            "app_name": self.app_name,
            "app_env": self.app_env,
            "neo4j_uri": self.neo4j_uri,
            "neo4j_database": self.neo4j_database,
            "neo4j_configured": self.is_neo4j_configured,
            "openai_model": self.openai_model,
            "openai_configured": self.is_openai_configured,
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
