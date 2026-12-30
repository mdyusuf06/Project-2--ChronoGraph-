"""Application settings loaded from environment variables and the root .env file."""

from functools import lru_cache
from pathlib import Path
from typing import Optional, Union

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE_PATH = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    """Central configuration; importing this module does not require credentials."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE_PATH),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    neo4j_uri: str = "bolt://localhost:7687"
    neo4j_user: str = "neo4j"
    neo4j_password: str = "chronograph123"
    neo4j_database: str = "neo4j"

    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3"

    chronograph_use_mock_data: bool = True
    chronograph_raw_dir: Path = Path("data/raw")
    chronograph_mock_dir: Path = Path("data_engineering/mock_data")

    slack_bot_token: Optional[str] = None
    slack_channel_ids: Union[str, list[str]] = Field(default_factory=list)

    github_token: Optional[str] = None
    github_repo: Optional[str] = None

    jira_server: Optional[str] = None
    jira_email: Optional[str] = None
    jira_api_token: Optional[str] = None
    jira_project_key: str = "INFRA"

    openai_api_key: Optional[str] = None

    @field_validator("slack_channel_ids", mode="after")
    @classmethod
    def parse_slack_channel_ids(cls, value: Union[str, list[str]]) -> list[str]:
        """Accept either a JSON list or a comma-separated string from .env."""
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return [str(item).strip() for item in value if str(item).strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return one cached settings object per process."""
    return Settings()
