"""Unit tests for Day 12 natural language to Cypher generation."""

from types import SimpleNamespace
from unittest.mock import MagicMock

from app.config import Settings
from app.rag.cypher_generator import generate_cypher, strip_markdown_fences
from app.retrieval.cypher_prototypes import is_read_only_cypher


def test_strip_markdown_fences_cleans_cypher_block() -> None:
    """Code fences around Cypher output are stripped cleanly."""
    raw = "```cypher\nMATCH (n:Person) RETURN n LIMIT 5\n```"
    assert strip_markdown_fences(raw) == "MATCH (n:Person) RETURN n LIMIT 5"


def test_generate_cypher_template_for_who_question() -> None:
    """Offline mode maps Week 2 example to who_supported_technology prototype."""
    settings = Settings(_env_file=None, OPENAI_API_KEY="")
    result = generate_cypher(
        "Who supported the GCP migration in 2023?",
        use_llm=False,
        settings=settings,
    )
    assert result.mode == "template"
    assert result.prototype_name == "who_supported_technology"
    assert result.parameters["technology_name"] == "GCP"
    assert result.parameters["start_time"] == "2023-01-01T00:00:00Z"
    assert result.parameters["end_time"] == "2023-12-31T23:59:59Z"
    assert is_read_only_cypher(result.cypher)


def test_generate_cypher_template_for_why_and_what_questions() -> None:
    """Why and what intents select decision_rationale and implementation_trail."""
    settings = Settings(_env_file=None, OPENAI_API_KEY="")

    why_result = generate_cypher(
        "Why did we migrate from AWS to GCP in 2023?",
        use_llm=False,
        settings=settings,
    )
    assert why_result.prototype_name == "decision_rationale"
    assert why_result.parameters["topic_name"] == "AWS"
    assert is_read_only_cypher(why_result.cypher)

    what_result = generate_cypher(
        "What commits implemented the GCP decision?",
        use_llm=False,
        settings=settings,
    )
    assert what_result.prototype_name == "implementation_trail"
    assert what_result.parameters["topic_name"] == "GCP"


def test_generate_cypher_uses_llm_and_strips_fences() -> None:
    """When an LLM returns fenced read-only Cypher, mode is 'llm' and fences are removed."""
    mock_llm = MagicMock()
    mock_llm.invoke.return_value = SimpleNamespace(
        content="```cypher\nMATCH (p:Person)-[r:ADVOCATED_FOR]->(t:Technology {name: 'GCP'}) RETURN p.name, r.timestamp ORDER BY r.timestamp ASC LIMIT 10\n```"
    )
    settings = Settings(_env_file=None, OPENAI_API_KEY="sk-test")

    result = generate_cypher(
        "Who supported GCP in 2023?",
        use_llm=True,
        settings=settings,
        llm=mock_llm,
    )
    assert result.mode == "llm"
    assert result.prototype_name is None
    assert result.cypher.startswith("MATCH (p:Person)")
    assert "```" not in result.cypher
    assert is_read_only_cypher(result.cypher)
    mock_llm.invoke.assert_called_once()


def test_generate_cypher_retries_on_unsafe_llm_output() -> None:
    """If first LLM response contains DELETE, retry prompt fixes it."""
    mock_llm = MagicMock()
    mock_llm.invoke.side_effect = [
        SimpleNamespace(content="MATCH (n) DELETE n"),
        SimpleNamespace(content="MATCH (p:Person)-[r]->(t) RETURN p.name, r.timestamp ORDER BY r.timestamp ASC LIMIT 10"),
    ]
    settings = Settings(_env_file=None, OPENAI_API_KEY="sk-test")

    result = generate_cypher(
        "Who supported GCP?",
        use_llm=True,
        settings=settings,
        llm=mock_llm,
    )
    assert result.mode == "llm"
    assert is_read_only_cypher(result.cypher)
    assert mock_llm.invoke.call_count == 2


def test_generate_cypher_falls_back_to_template_if_retry_stays_unsafe() -> None:
    """If both LLM attempts are unsafe, generator safely falls back to template."""
    mock_llm = MagicMock()
    mock_llm.invoke.side_effect = [
        SimpleNamespace(content="CREATE (n:Evil) RETURN n"),
        SimpleNamespace(content="DROP DATABASE neo4j"),
    ]
    settings = Settings(_env_file=None, OPENAI_API_KEY="sk-test")

    result = generate_cypher(
        "Who supported GCP in 2023?",
        use_llm=True,
        settings=settings,
        llm=mock_llm,
    )
    assert result.mode == "template"
    assert result.prototype_name == "who_supported_technology"
    assert is_read_only_cypher(result.cypher)
