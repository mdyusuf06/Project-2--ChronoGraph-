"""Unit tests for Day 8 Pydantic request and response schemas."""

import pytest
from pydantic import ValidationError

from app.schemas import (
    AskRequest,
    AskResponse,
    Citation,
    GraphEdge,
    GraphNode,
    QueryUnderstanding,
    Subgraph,
    TimeRange,
)


def test_ask_request_trims_whitespace_and_accepts_session_id() -> None:
    """Valid AskRequest trims question whitespace and preserves session_id."""
    req = AskRequest(
        question="  Who supported the GCP migration in 2023?  ",
        session_id="  sess-123  ",
    )
    assert req.question == "Who supported the GCP migration in 2023?"
    assert req.session_id == "sess-123"
    assert req.stream is False


def test_ask_request_normalizes_blank_session_id_to_none() -> None:
    """An empty or whitespace-only session_id normalizes to None."""
    req = AskRequest(question="Why did we switch from AWS to GCP?", session_id="   ")
    assert req.session_id is None


@pytest.mark.parametrize("bad_question", ["", "   ", "\n\t"])
def test_ask_request_rejects_blank_question(bad_question: str) -> None:
    """Blank or whitespace-only questions must fail validation."""
    with pytest.raises(ValidationError):
        AskRequest(question=bad_question)


def test_ask_request_rejects_overlong_question() -> None:
    """Questions longer than 2000 characters must fail validation."""
    with pytest.raises(ValidationError):
        AskRequest(question="x" * 2001)


def test_query_understanding_matches_shared_intermediate_format() -> None:
    """QueryUnderstanding serializes to expected entities/time_range/intent dict."""
    understanding = QueryUnderstanding(
        entities=["GCP"],
        time_range=TimeRange(start="2023-01-01", end="2023-12-31"),
        intent="who",
    )
    assert understanding.model_dump() == {
        "entities": ["GCP"],
        "time_range": {"start": "2023-01-01", "end": "2023-12-31"},
        "intent": "who",
    }


def test_ask_response_serializes_shared_contract_shape() -> None:
    """AskResponse includes answer, citations, and subgraph{nodes, edges}."""
    response = AskResponse(
        answer="Alice supported migrating core services to GCP in March 2023.",
        citations=[
            Citation(
                source_id="slack_145",
                source_type="slack",
                author="Alice",
                timestamp="2023-03-05T14:00:00Z",
            )
        ],
        subgraph=Subgraph(
            nodes=[
                GraphNode(id="p_alice", label="Person", name="Alice"),
                GraphNode(id="t_gcp", label="Technology", name="GCP"),
            ],
            edges=[
                GraphEdge(
                    source="p_alice",
                    target="t_gcp",
                    relation="ADVOCATED_FOR",
                    timestamp="2023-03-05T14:00:00Z",
                    source_id="slack_145",
                )
            ],
        ),
        session_id="sess-123",
    )
    payload = response.model_dump()
    assert payload["answer"].startswith("Alice supported")
    assert len(payload["citations"]) == 1
    assert len(payload["subgraph"]["nodes"]) == 2
    assert len(payload["subgraph"]["edges"]) == 1
