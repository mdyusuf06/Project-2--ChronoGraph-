from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # Neo4j
    neo4j_uri: str = "bolt://localhost:7687"
    neo4j_user: str = "neo4j"
    neo4j_password: str = "chronograph123"

    # Ollama
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3"

    # Slack
    slack_bot_token: str
    slack_channel_ids: list[str] = []

    # GitHub
    github_token: str
    github_repo: str

    # Jira
    jira_server: str
    jira_email: str
    jira_api_token: str
    jira_project_key: str = "INFRA"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
