from functools import lru_cache
from pathlib import Path
from typing import Optional, Union

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE_PATH = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    # Neo4j
    neo4j_uri: str = "bolt://localhost:7687"
    neo4j_user: str = "neo4j"
    neo4j_password: str = "chronograph123"

    # Ollama
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3"

    # Slack
    slack_bot_token: str = ""
    slack_channel_ids: Union[str, list[str]] = []

    # GitHub
    github_token: str = ""
    github_repo: str = ""

    # Jira
    jira_server: str = ""
    jira_email: str = ""
    jira_api_token: str = ""
    jira_project_key: str = "INFRA"

    # OpenAI (optional synthesis)
    openai_api_key: Optional[str] = None

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE_PATH),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("slack_channel_ids", mode="after")
    @classmethod
    def parse_slack_channel_ids(cls, value: Union[str, list[str]]) -> list[str]:
        """Accept either a JSON list or a comma-separated string from .env."""
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return [str(item).strip() for item in value if str(item).strip()]


@lru_cache()
def get_settings() -> Settings:
    return Settings()
