"""Natural language to Cypher generator for ChronoGraph Temporal RAG.

Combines Day 10 QueryUnderstanding, Day 11 LangChain Text-to-Cypher prompts,
and Day 5 read-only Cypher prototypes with safe retry and template fallback.
"""

from dataclasses import dataclass, field
import re
from typing import Any

from app.config import Settings, get_settings
from app.prompts.cypher_prompts import (
    CHRONOGRAPH_SCHEMA_TEXT,
    format_cypher_prompt_inputs,
    get_cypher_retry_prompt,
    get_text_to_cypher_prompt,
)
from app.rag.intent_classifier import suggest_cypher_prototype, understand_query
from app.retrieval.cypher_prototypes import get_cypher_prototype, is_read_only_cypher
from app.schemas import QueryUnderstanding

_FENCE_PATTERN = re.compile(r"^```(?:cypher|sql)?\s*|\s*```$", re.IGNORECASE)


@dataclass(frozen=True)
class GeneratedCypher:
    """Result of translating a natural-language question into Cypher."""

    cypher: str
    parameters: dict[str, Any] = field(default_factory=dict)
    understanding: QueryUnderstanding = field(default_factory=QueryUnderstanding)
    mode: str = "template"
    prototype_name: str | None = None


def strip_markdown_fences(raw_text: str) -> str:
    """Remove optional markdown code fences from LLM-generated Cypher."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = _FENCE_PATTERN.sub("", cleaned).strip()
    return cleaned


def _to_iso_bounds(understanding: QueryUnderstanding) -> tuple[str | None, str | None]:
    """Convert YYYY-MM-DD dates in QueryUnderstanding to UTC ISO timestamps."""
    start = (
        f"{understanding.time_range.start}T00:00:00Z"
        if understanding.time_range.start
        else None
    )
    end = (
        f"{understanding.time_range.end}T23:59:59Z"
        if understanding.time_range.end
        else None
    )
    return start, end


def build_template_cypher(
    understanding: QueryUnderstanding,
    limit: int = 25,
) -> GeneratedCypher:
    """Build a parameterized, strictly read-only Cypher query from Day 5 prototypes."""
    prototype_name = suggest_cypher_prototype(understanding.intent)
    prototype = get_cypher_prototype(prototype_name)

    primary_entity = understanding.entities[0] if understanding.entities else ""
    start_time, end_time = _to_iso_bounds(understanding)

    param_values: dict[str, Any] = {
        "entity_name": primary_entity,
        "technology_name": primary_entity,
        "topic_name": primary_entity,
        "person_name": primary_entity,
        "start_time": start_time,
        "end_time": end_time,
        "limit": limit,
    }
    filtered_params = {
        key: param_values.get(key) for key in prototype.parameters
    }

    return GeneratedCypher(
        cypher=prototype.query,
        parameters=filtered_params,
        understanding=understanding,
        mode="template",
        prototype_name=prototype.name,
    )


def _invoke_llm_cypher(
    question: str,
    understanding: QueryUnderstanding,
    llm: Any,
) -> str | None:
    """Generate Cypher with an LLM and retry once if unsafe or empty."""
    prompt = get_text_to_cypher_prompt()
    inputs = format_cypher_prompt_inputs(question, understanding)

    response = llm.invoke(prompt.format_messages(**inputs))
    candidate = strip_markdown_fences(str(getattr(response, "content", response)))
    if is_read_only_cypher(candidate) and "RETURN" in candidate.upper():
        return candidate

    retry_prompt = get_cypher_retry_prompt()
    retry_messages = retry_prompt.format_messages(
        schema=CHRONOGRAPH_SCHEMA_TEXT,
        question=question,
        failed_cypher=candidate or "<empty>",
        error_message="Query must be non-empty, read-only, and contain a RETURN clause.",
    )
    retry_response = llm.invoke(retry_messages)
    retried = strip_markdown_fences(str(getattr(retry_response, "content", retry_response)))
    if is_read_only_cypher(retried) and "RETURN" in retried.upper():
        return retried
    return None


def generate_cypher(
    question: str,
    use_llm: bool = True,
    settings: Settings | None = None,
    llm: Any | None = None,
    limit: int = 25,
) -> GeneratedCypher:
    """Translate a natural-language question into a safe read-only Cypher query."""
    understanding = understand_query(question)
    active_settings = settings or get_settings()

    active_llm = llm
    if active_llm is None and use_llm and active_settings.is_openai_configured:
        try:
            from langchain_openai import ChatOpenAI

            active_llm = ChatOpenAI(
                model=active_settings.openai_model,
                api_key=active_settings.openai_api_key,
                temperature=0,
            )
        except Exception:
            active_llm = None

    if use_llm and active_llm is not None:
        try:
            llm_cypher = _invoke_llm_cypher(question, understanding, active_llm)
            if llm_cypher:
                start_time, end_time = _to_iso_bounds(understanding)
                return GeneratedCypher(
                    cypher=llm_cypher,
                    parameters={"start_time": start_time, "end_time": end_time, "limit": limit},
                    understanding=understanding,
                    mode="llm",
                    prototype_name=None,
                )
        except Exception:
            pass

    return build_template_cypher(understanding, limit=limit)
