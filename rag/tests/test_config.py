"""Unit tests for Day 6 configuration and Neo4j read-only safety."""

import pytest

from app.config import Settings
from app.database import Neo4jClient, Neo4jConnectionError, ReadOnlyQueryError


def test_settings_mask_secrets_in_safe_summary() -> None:
    """safe_summary() must never expose Neo4j passwords or OpenAI API keys."""
    settings = Settings(
        _env_file=None,
        NEO4J_URI="bolt://localhost:7687",
        NEO4J_USER="neo4j",
        NEO4J_PASSWORD="super-secret-password",
        OPENAI_API_KEY="sk-test-secret-key",
    )
    summary = settings.safe_summary()
    assert summary["neo4j_configured"] is True
    assert summary["openai_configured"] is True
    summary_text = str(summary)
    assert "super-secret-password" not in summary_text
    assert "sk-test-secret-key" not in summary_text


def test_placeholder_openai_key_is_not_marked_configured() -> None:
    """The .env.example placeholder key should be treated as unconfigured."""
    settings = Settings(
        _env_file=None,
        OPENAI_API_KEY="your_openai_api_key_here",
    )
    assert settings.is_openai_configured is False


def test_execute_read_blocks_write_queries_before_connecting() -> None:
    """Mutating Cypher queries must raise ReadOnlyQueryError immediately."""
    settings = Settings(_env_file=None)
    client = Neo4jClient(settings=settings)
    with pytest.raises(ReadOnlyQueryError):
        client.execute_read("CREATE (n:Person {name: 'Bad'}) RETURN n")


def test_connect_without_credentials_raises_clear_error() -> None:
    """Calling connect() without credentials should raise Neo4jConnectionError."""
    settings = Settings(_env_file=None, NEO4J_PASSWORD="")
    client = Neo4jClient(settings=settings)
    with pytest.raises(Neo4jConnectionError, match="not configured"):
        client.connect()
