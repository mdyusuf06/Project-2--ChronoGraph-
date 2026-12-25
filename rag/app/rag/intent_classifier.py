"""Query intent classification and unified query understanding for ChronoGraph.

Classifies natural-language forensic questions into core investigative intents
(`who`, `why`, `when`, `evolution`, `what`, `general`) and combines intent
with entity/time extraction into `QueryUnderstanding`.
"""

import re

from app.config import Settings, get_settings
from app.rag.entity_extractor import extract_entities_and_time
from app.schemas import QueryUnderstanding

SUPPORTED_INTENTS: tuple[str, ...] = (
    "who",
    "why",
    "when",
    "evolution",
    "what",
    "general",
)

_EVOLUTION_PATTERN = re.compile(
    r"\b(evolve|evolution|over\s+time|timeline|history|opinion\s+shift|"
    r"stance\s+change|changed\s+.*(?:mind|stance|opinion)|progression)\b",
    re.IGNORECASE,
)
_WHO_PATTERN = re.compile(
    r"\b(who|which\s+(?:engineer|person|developer|member|team)|"
    r"drove|supported|advocated|opposed|authored|committed)\b",
    re.IGNORECASE,
)
_WHY_PATTERN = re.compile(
    r"\b(why|reason|reasons|rationale|concern|concerns|motivation|cause)\b",
    re.IGNORECASE,
)
_WHEN_PATTERN = re.compile(
    r"\b(when|what\s+(?:date|time|month|year)|how\s+soon|before\s+or\s+after)\b",
    re.IGNORECASE,
)
_WHAT_PATTERN = re.compile(
    r"\b(what|which\s+(?:commits?|tickets?|prs?|decisions?|files?)|list|show|summarize)\b",
    re.IGNORECASE,
)

_INTENT_TO_PROTOTYPE: dict[str, str] = {
    "who": "who_supported_technology",
    "why": "decision_rationale",
    "when": "entity_timeline",
    "evolution": "entity_timeline",
    "what": "implementation_trail",
    "general": "entity_timeline",
}


def _classify_with_llm(question: str, settings: Settings) -> str | None:
    """Optionally classify intent using GPT-4o when OpenAI is configured."""
    try:
        from langchain_openai import ChatOpenAI

        llm = ChatOpenAI(
            model=settings.openai_model,
            api_key=settings.openai_api_key,
            temperature=0,
        )
        prompt = (
            "Classify the forensic question into exactly one label from: "
            f"{', '.join(SUPPORTED_INTENTS)}. Return only the single lowercase word.\n"
            f"Question: {question}"
        )
        label = str(llm.invoke(prompt).content).strip().lower()
        return label if label in SUPPORTED_INTENTS else None
    except Exception:
        return None


def classify_intent(
    question: str,
    use_llm: bool = False,
    settings: Settings | None = None,
) -> str:
    """Classify a forensic question into one of SUPPORTED_INTENTS."""
    cleaned = (question or "").strip()
    if not cleaned:
        return "general"

    if use_llm:
        active_settings = settings or get_settings()
        if active_settings.is_openai_configured:
            llm_intent = _classify_with_llm(cleaned, active_settings)
            if llm_intent is not None:
                return llm_intent

    if _EVOLUTION_PATTERN.search(cleaned):
        return "evolution"
    if _WHO_PATTERN.search(cleaned):
        return "who"
    if _WHY_PATTERN.search(cleaned):
        return "why"
    if _WHEN_PATTERN.search(cleaned):
        return "when"
    if _WHAT_PATTERN.search(cleaned):
        return "what"
    return "general"


def suggest_cypher_prototype(intent: str) -> str:
    """Map a classified intent to the closest Day 5 Cypher prototype name."""
    return _INTENT_TO_PROTOTYPE.get(intent, "entity_timeline")


def understand_query(
    question: str,
    use_llm: bool = False,
    settings: Settings | None = None,
) -> QueryUnderstanding:
    """Extract entities, time range, and intent into a QueryUnderstanding model."""
    entities, time_range = extract_entities_and_time(
        question,
        use_llm=use_llm,
        settings=settings,
    )
    intent = classify_intent(
        question,
        use_llm=use_llm,
        settings=settings,
    )
    return QueryUnderstanding(
        entities=entities,
        time_range=time_range,
        intent=intent,
    )
