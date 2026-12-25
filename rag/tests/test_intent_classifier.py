"""Unit tests for Day 10 query intent classification and query understanding."""

import pytest

from app.rag.intent_classifier import (
    SUPPORTED_INTENTS,
    classify_intent,
    suggest_cypher_prototype,
    understand_query,
)


@pytest.mark.parametrize(
    ("question", "expected_intent"),
    [
        ("Who supported the GCP migration in 2023?", "who"),
        ("Why did we migrate from AWS to GCP in 2023?", "why"),
        ("When did Bob commit the GKE Terraform changes?", "when"),
        ("How did our cloud architecture evolve over time in 2023?", "evolution"),
        ("How did Bob's opinion shift on GCP?", "evolution"),
        ("What commits implemented the GCP decision?", "what"),
        ("GCP migration details", "general"),
        ("", "general"),
    ],
)
def test_classify_intent_detects_forensic_categories(
    question: str, expected_intent: str
) -> None:
    """Verify intent classification across all supported forensic question types."""
    intent = classify_intent(question)
    assert intent in SUPPORTED_INTENTS
    assert intent == expected_intent


def test_understand_query_matches_week2_intermediate_example() -> None:
    """End-to-end Week 2 example returns entities, time_range, and intent."""
    result = understand_query("Who supported the GCP migration in 2023?")
    assert result.model_dump() == {
        "entities": ["GCP"],
        "time_range": {"start": "2023-01-01", "end": "2023-12-31"},
        "intent": "who",
    }


def test_understand_query_matches_week3_why_example() -> None:
    """Week 3 example detects AWS, GCP, 2023, and why intent."""
    result = understand_query("Why did we migrate from AWS to GCP in 2023?")
    assert result.entities == ["AWS", "GCP"]
    assert result.time_range.start == "2023-01-01"
    assert result.time_range.end == "2023-12-31"
    assert result.intent == "why"


def test_suggest_cypher_prototype_maps_known_and_fallback_intents() -> None:
    """Intent-to-prototype mapping returns valid Day 5 prototype names."""
    assert suggest_cypher_prototype("who") == "who_supported_technology"
    assert suggest_cypher_prototype("why") == "decision_rationale"
    assert suggest_cypher_prototype("what") == "implementation_trail"
    assert suggest_cypher_prototype("unknown_intent") == "entity_timeline"
