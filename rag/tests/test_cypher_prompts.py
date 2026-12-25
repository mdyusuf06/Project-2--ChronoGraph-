"""Unit tests for Day 11 schema-aware Text-to-Cypher prompt templates."""

from app.prompts.cypher_prompts import (
    CHRONOGRAPH_SCHEMA_TEXT,
    format_cypher_prompt_inputs,
    get_cypher_retry_prompt,
    get_text_to_cypher_prompt,
)
from app.schemas import QueryUnderstanding, TimeRange


def test_schema_text_contains_all_shared_labels_and_temporal_fields() -> None:
    """Schema text must include all shared labels, key edges, and temporal fields."""
    for expected in (
        "Person",
        "Technology",
        "Decision",
        "Ticket",
        "Commit",
        "Concern",
        "ADVOCATED_FOR",
        "ARGUED_AGAINST",
        "COMMITTED_CODE",
        "timestamp",
        "valid_from",
        "valid_to",
        "source_id",
    ):
        assert expected in CHRONOGRAPH_SCHEMA_TEXT


def test_text_to_cypher_prompt_renders_with_understanding() -> None:
    """Prompt formats question, intent, entities, time bounds, and read-only rules."""
    prompt = get_text_to_cypher_prompt()
    understanding = QueryUnderstanding(
        entities=["GCP"],
        time_range=TimeRange(start="2023-01-01", end="2023-12-31"),
        intent="who",
    )
    inputs = format_cypher_prompt_inputs(
        "Who supported the GCP migration in 2023?",
        understanding,
    )
    messages = prompt.format_messages(**inputs)
    assert len(messages) == 2

    system_text = messages[0].content
    human_text = messages[1].content
    assert "READ-ONLY ONLY" in system_text
    assert "ORDER BY" in system_text
    assert "source_id" in system_text
    assert "Detected Intent: who" in human_text
    assert "Detected Entities: GCP" in human_text
    assert "2023-01-01T00:00:00Z" in human_text
    assert "2023-12-31T23:59:59Z" in human_text


def test_format_cypher_prompt_inputs_handles_empty_understanding() -> None:
    """Empty entities and dates serialize cleanly as 'none'."""
    inputs = format_cypher_prompt_inputs("What happened?", QueryUnderstanding())
    assert inputs["entities"] == "none"
    assert inputs["start_time"] == "none"
    assert inputs["end_time"] == "none"
    assert inputs["intent"] == "general"


def test_cypher_retry_prompt_renders_error_context() -> None:
    """Retry prompt includes the failed Cypher and error message for correction."""
    prompt = get_cypher_retry_prompt()
    messages = prompt.format_messages(
        schema=CHRONOGRAPH_SCHEMA_TEXT,
        question="Why did we switch to GCP?",
        failed_cypher="MATCH (n) DELETE n",
        error_message="Write clauses are forbidden",
    )
    assert len(messages) == 2
    assert "MATCH (n) DELETE n" in messages[1].content
    assert "Write clauses are forbidden" in messages[1].content
