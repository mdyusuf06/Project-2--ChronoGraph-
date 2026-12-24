"""Query entity and temporal range extraction for ChronoGraph Temporal RAG.

Provides deterministic, offline-safe extraction of entities (technologies,
people, Jira tickets) and normalized ISO date ranges (`start`, `end`), with
an optional GPT-4o structured refinement hook when an OpenAI key is present.
"""

from calendar import monthrange
import json
import re
from typing import Any

from app.config import Settings, get_settings
from app.schemas import TimeRange

_TECH_ALIASES: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\bamazon\s+web\s+services\b|\baws\b", re.IGNORECASE), "AWS"),
    (re.compile(r"\bgoogle\s+cloud\s+platform\b|\bgoogle\s+cloud\b|\bgcp\b", re.IGNORECASE), "GCP"),
    (re.compile(r"\bkubernetes\b|\bk8s\b", re.IGNORECASE), "Kubernetes"),
    (re.compile(r"\bgke\b", re.IGNORECASE), "GKE"),
    (re.compile(r"\beks\b", re.IGNORECASE), "EKS"),
    (re.compile(r"\bterraform\b", re.IGNORECASE), "Terraform"),
    (re.compile(r"\bdocker\b", re.IGNORECASE), "Docker"),
    (re.compile(r"\bneo4j\b", re.IGNORECASE), "Neo4j"),
    (re.compile(r"\bslack\b", re.IGNORECASE), "Slack"),
    (re.compile(r"\bjira\b", re.IGNORECASE), "Jira"),
    (re.compile(r"\bgithub\b", re.IGNORECASE), "GitHub"),
)

_TICKET_PATTERN = re.compile(r"\b([A-Z]{2,10}-\d+)\b")
_PROPER_NOUN_PATTERN = re.compile(r"\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)\b")

_STOP_WORDS = {
    "Who",
    "Why",
    "When",
    "What",
    "Where",
    "Which",
    "How",
    "Did",
    "Does",
    "Was",
    "Were",
    "Are",
    "Is",
    "Can",
    "Could",
    "Compare",
    "Describe",
    "Check",
    "Analyze",
    "Tell",
    "Show",
    "List",
    "Explain",
    "Summarize",
    "Find",
    "Trace",
    "Before",
    "After",
    "Between",
    "During",
    "Since",
    "Until",
    "From",
    "The",
    "And",
    "For",
}

_MONTHS: dict[str, int] = {
    "january": 1,
    "jan": 1,
    "february": 2,
    "feb": 2,
    "march": 3,
    "mar": 3,
    "april": 4,
    "apr": 4,
    "may": 5,
    "june": 6,
    "jun": 6,
    "july": 7,
    "jul": 7,
    "august": 8,
    "aug": 8,
    "september": 9,
    "sep": 9,
    "sept": 9,
    "october": 10,
    "oct": 10,
    "november": 11,
    "nov": 11,
    "december": 12,
    "dec": 12,
}

_ISO_DATE_PATTERN = re.compile(r"\b(\d{4}-\d{2}-\d{2})\b")
_BEFORE_ISO_PATTERN = re.compile(r"\b(?:before|until|by)\s+(\d{4}-\d{2}-\d{2})\b", re.IGNORECASE)
_AFTER_ISO_PATTERN = re.compile(r"\b(?:after|since|from)\s+(\d{4}-\d{2}-\d{2})\b", re.IGNORECASE)
_QUARTER_PATTERN = re.compile(r"\bQ([1-4])\s*(?:of\s+)?((?:19|20)\d{2})\b", re.IGNORECASE)
_MONTH_YEAR_PATTERN = re.compile(
    r"\b(" + "|".join(_MONTHS.keys()) + r")\s+((?:19|20)\d{2})\b",
    re.IGNORECASE,
)
_YEAR_RANGE_PATTERN = re.compile(
    r"\b(?:from|between)\s+((?:19|20)\d{2})\s+(?:to|and|-)\s+((?:19|20)\d{2})\b",
    re.IGNORECASE,
)
_YEAR_PATTERN = re.compile(r"\b((?:19|20)\d{2})\b")


def extract_time_range(question: str) -> TimeRange:
    """Extract normalized ISO start/end dates from a natural-language question."""
    if not question:
        return TimeRange()

    before_match = _BEFORE_ISO_PATTERN.search(question)
    after_match = _AFTER_ISO_PATTERN.search(question)
    iso_dates = _ISO_DATE_PATTERN.findall(question)

    if len(iso_dates) >= 2:
        start_date, end_date = sorted(iso_dates[:2])
        return TimeRange(start=start_date, end=end_date)
    if before_match and not after_match:
        return TimeRange(start=None, end=before_match.group(1))
    if after_match and not before_match:
        return TimeRange(start=after_match.group(1), end=None)
    if len(iso_dates) == 1:
        return TimeRange(start=iso_dates[0], end=iso_dates[0])

    quarter_match = _QUARTER_PATTERN.search(question)
    if quarter_match:
        quarter = int(quarter_match.group(1))
        year = int(quarter_match.group(2))
        start_month = (quarter - 1) * 3 + 1
        end_month = start_month + 2
        last_day = monthrange(year, end_month)[1]
        return TimeRange(
            start=f"{year:04d}-{start_month:02d}-01",
            end=f"{year:04d}-{end_month:02d}-{last_day:02d}",
        )

    month_match = _MONTH_YEAR_PATTERN.search(question)
    if month_match:
        month_num = _MONTHS[month_match.group(1).lower()]
        year = int(month_match.group(2))
        last_day = monthrange(year, month_num)[1]
        return TimeRange(
            start=f"{year:04d}-{month_num:02d}-01",
            end=f"{year:04d}-{month_num:02d}-{last_day:02d}",
        )

    year_range_match = _YEAR_RANGE_PATTERN.search(question)
    if year_range_match:
        y1, y2 = sorted((int(year_range_match.group(1)), int(year_range_match.group(2))))
        return TimeRange(start=f"{y1:04d}-01-01", end=f"{y2:04d}-12-31")

    years = [int(y) for y in _YEAR_PATTERN.findall(question)]
    if len(years) >= 2:
        y1, y2 = min(years), max(years)
        return TimeRange(start=f"{y1:04d}-01-01", end=f"{y2:04d}-12-31")
    if len(years) == 1:
        year = years[0]
        return TimeRange(start=f"{year:04d}-01-01", end=f"{year:04d}-12-31")

    return TimeRange()


def _overlaps_span(start: int, end: int, spans: list[tuple[int, int]]) -> bool:
    """Return True if [start, end) overlaps any already-matched span."""
    return any(not (end <= s_start or start >= s_end) for s_start, s_end in spans)


def extract_entities(question: str) -> list[str]:
    """Extract normalized entities (technologies, tickets, people) from a question."""
    if not question:
        return []

    found: list[tuple[int, str]] = []
    consumed_spans: list[tuple[int, int]] = []

    for pattern, canonical in _TECH_ALIASES:
        for match in pattern.finditer(question):
            found.append((match.start(), canonical))
            consumed_spans.append((match.start(), match.end()))

    for match in _TICKET_PATTERN.finditer(question):
        found.append((match.start(), match.group(1)))
        consumed_spans.append((match.start(), match.end()))

    for match in _PROPER_NOUN_PATTERN.finditer(question):
        if _overlaps_span(match.start(), match.end(), consumed_spans):
            continue
        token = match.group(1)
        words = token.split()
        # Strip a leading sentence-starter stop word (e.g., "Compare Amazon" -> "Amazon")
        if words[0] in _STOP_WORDS:
            if len(words) == 1:
                continue
            token = " ".join(words[1:])
            words = token.split()
        if token in _STOP_WORDS or words[0].lower() in _MONTHS:
            continue
        if any(canonical.lower() == token.lower() for _, canonical in found):
            continue
        found.append((match.start(), token))

    found.sort(key=lambda item: item[0])

    unique_entities: list[str] = []
    seen_lower: set[str] = set()
    for _, entity in found:
        key = entity.lower()
        if key not in seen_lower:
            seen_lower.add(key)
            unique_entities.append(entity)
    return unique_entities


def _extract_with_llm(question: str, settings: Settings) -> tuple[list[str], TimeRange] | None:
    """Optionally refine entity/time extraction with GPT-4o if configured."""
    try:
        from langchain_openai import ChatOpenAI

        llm = ChatOpenAI(
            model=settings.openai_model,
            api_key=settings.openai_api_key,
            temperature=0,
        )
        prompt = (
            "Extract key entities (technologies, people, tickets) and ISO dates "
            "(start, end as YYYY-MM-DD or null) from the question. "
            'Return strict JSON: {"entities": [...], "start": "...", "end": "..."}.\n'
            f"Question: {question}"
        )
        response = llm.invoke(prompt)
        data: dict[str, Any] = json.loads(str(response.content))
        entities = [str(item).strip() for item in data.get("entities", []) if str(item).strip()]
        time_range = TimeRange(start=data.get("start"), end=data.get("end"))
        return entities, time_range
    except Exception:
        return None


def extract_entities_and_time(
    question: str,
    use_llm: bool = False,
    settings: Settings | None = None,
) -> tuple[list[str], TimeRange]:
    """Extract entities and time range, using deterministic rules by default."""
    if use_llm:
        active_settings = settings or get_settings()
        if active_settings.is_openai_configured:
            llm_result = _extract_with_llm(question, active_settings)
            if llm_result is not None:
                return llm_result

    return extract_entities(question), extract_time_range(question)
