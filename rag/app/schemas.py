"""Pydantic request, intermediate, and response schemas for ChronoGraph RAG API.

Follows the shared `/ask` contract:
POST /ask {question, session_id} -> {answer, citations[], subgraph{nodes, edges}}
"""

from typing import Any

from pydantic import BaseModel, Field, field_validator


class AskRequest(BaseModel):
    """Input payload for the forensic Q&A `/ask` endpoint."""

    question: str = Field(
        ...,
        min_length=1,
        max_length=2000,
        description="Natural-language forensic question from the investigator.",
        examples=["Who supported the GCP migration in 2023?"],
    )
    session_id: str | None = Field(
        default=None,
        max_length=128,
        description="Optional conversation session identifier for follow-up memory.",
        examples=["session-001"],
    )
    stream: bool = Field(
        default=False,
        description="Whether to request Server-Sent Events (SSE) streaming output.",
    )

    @field_validator("question")
    @classmethod
    def validate_non_blank_question(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank questions."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("question must not be empty or whitespace only")
        return cleaned

    @field_validator("session_id")
    @classmethod
    def clean_session_id(cls, value: str | None) -> str | None:
        """Normalize empty session_id strings to None."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class TimeRange(BaseModel):
    """Normalized UTC ISO date/time boundaries extracted from a question."""

    start: str | None = None
    end: str | None = None


class QueryUnderstanding(BaseModel):
    """Intermediate structured representation of a user question."""

    entities: list[str] = Field(default_factory=list)
    time_range: TimeRange = Field(default_factory=TimeRange)
    intent: str = "general"


class Citation(BaseModel):
    """Source reference linking an answer statement back to raw evidence."""

    source_id: str
    source_type: str = "unknown"
    author: str | None = None
    timestamp: str | None = None
    url: str | None = None
    snippet: str | None = None


class GraphNode(BaseModel):
    """Node entry inside the returned forensic subgraph."""

    id: str
    label: str
    name: str
    timestamp: str | None = None
    source_id: str | None = None
    properties: dict[str, Any] = Field(default_factory=dict)


class GraphEdge(BaseModel):
    """Directed relationship entry inside the returned forensic subgraph."""

    source: str
    target: str
    relation: str
    timestamp: str | None = None
    source_id: str | None = None
    confidence: float | None = None
    properties: dict[str, Any] = Field(default_factory=dict)


class Subgraph(BaseModel):
    """Graph slice returned alongside the narrative answer for UI rendering."""

    nodes: list[GraphNode] = Field(default_factory=list)
    edges: list[GraphEdge] = Field(default_factory=list)


class AskResponse(BaseModel):
    """Standard response payload for the `/ask` endpoint."""

    answer: str
    citations: list[Citation] = Field(default_factory=list)
    subgraph: Subgraph = Field(default_factory=Subgraph)
    session_id: str | None = None
    cypher_used: str | None = None
    understanding: QueryUnderstanding | None = None
