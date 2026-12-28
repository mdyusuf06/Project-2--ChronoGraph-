import re
from typing import Optional

from llama_index.llms.ollama import Ollama
from loguru import logger

from config.settings import get_settings
from graph_ml.neo4j.constraints import NODE_LABELS, RELATION_TYPES

_MUTATING_CYPHER_RE = re.compile(
    r"\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|LOAD\s+CSV|FOREACH)\b",
    re.IGNORECASE,
)

_CYPHER_PROMPT = """You are a Neo4j Cypher query generator for an enterprise forensics Knowledge Graph.
Translate the user's question into a SINGLE read-only Cypher query.

GRAPH SCHEMA:
- Node labels: {node_labels}
  Node properties: name (string), first_seen (ISO timestamp), source (string)
- Relationship types: {relation_types}
  Relationship properties: timestamp (ISO timestamp), source_id (string), confidence (float), evidence (string)

RULES:
1. Generate ONLY a read-only Cypher query (MATCH / OPTIONAL MATCH / WHERE / RETURN / ORDER BY / LIMIT).
2. NEVER use CREATE, MERGE, DELETE, DETACH, SET, REMOVE, or DROP.
3. Always include `r.timestamp AS timestamp` in RETURN when matching relationships so results can be sorted chronologically.
4. Use case-insensitive substring matching (`toLower(n.name) CONTAINS toLower('...')`) for entity names.
5. Return ONLY the Cypher query with no markdown fences or explanation.

QUESTION: {question}
CYPHER:"""


def _strip_code_fences(text: str) -> str:
    """Remove optional markdown code fences around a generated Cypher query."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:cypher)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def validate_read_only_cypher(cypher: str) -> str:
    """Validate that a Cypher query is non-empty and contains no mutating clauses."""
    cleaned = _strip_code_fences(cypher)
    if not cleaned:
        raise ValueError("Generated Cypher query is empty")
    # Strip quoted literals before checking for mutating keywords
    without_strings = re.sub(r"'[^']*'|\"[^\"]*\"", " ", cleaned)
    match = _MUTATING_CYPHER_RE.search(without_strings)
    if match:
        raise ValueError(f"Unsafe mutating Cypher clause rejected: {match.group(1).upper()}")
    return cleaned


class NLToCypherTranslator:
    """Translates natural-language forensic questions into read-only Cypher queries."""

    def __init__(self, llm: Optional[Ollama] = None):
        if llm is not None:
            self.llm = llm
        else:
            settings = get_settings()
            self.llm = Ollama(
                model=settings.ollama_model,
                base_url=settings.ollama_base_url,
                request_timeout=120.0,
            )

    def translate(self, question: str) -> str:
        """Translate a natural-language question into a validated read-only Cypher query."""
        if not question or not question.strip():
            raise ValueError("Question must not be empty")

        prompt = _CYPHER_PROMPT.format(
            node_labels=", ".join(NODE_LABELS),
            relation_types=", ".join(RELATION_TYPES),
            question=question.strip(),
        )
        response = self.llm.complete(prompt)
        cypher = validate_read_only_cypher(response.text)
        logger.debug(f"Translated question to Cypher:\n{cypher}")
        return cypher
