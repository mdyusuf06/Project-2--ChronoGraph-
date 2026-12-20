"""Initial read-only Cypher query prototypes for ChronoGraph Temporal RAG.

All queries follow the shared Neo4j schema contract documented in
docs/NEO4J_GRAPH_SCHEMA.md and use parameterized inputs ($param) to avoid
Cypher injection and ensure safe read-only execution.
"""

from dataclasses import dataclass
import re

_FORBIDDEN_WRITE_PATTERN = re.compile(
    r"\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|CALL\s+dbms)\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class CypherPrototype:
    """Represents a named, parameterized read-only Cypher query template."""

    name: str
    description: str
    parameters: tuple[str, ...]
    query: str


CYPHER_PROTOTYPES: dict[str, CypherPrototype] = {
    "entity_timeline": CypherPrototype(
        name="entity_timeline",
        description=(
            "Retrieve all time-stamped interactions connected to an entity "
            "(Person, Technology, Decision, Ticket, Commit, or Concern) within "
            "a UTC time window, sorted from earliest to latest."
        ),
        parameters=("entity_name", "start_time", "end_time", "limit"),
        query="""
MATCH (n)-[r]-(m)
WHERE (toLower(coalesce(n.name, n.title, n.ticket_key, '')) CONTAINS toLower($entity_name)
    OR toLower(coalesce(m.name, m.title, m.ticket_key, '')) CONTAINS toLower($entity_name))
  AND ($start_time IS NULL OR r.timestamp >= $start_time)
  AND ($end_time IS NULL OR r.timestamp <= $end_time)
RETURN
  coalesce(n.name, n.title, n.ticket_key, n.id) AS source_entity,
  labels(n) AS source_labels,
  type(r) AS relation,
  coalesce(m.name, m.title, m.ticket_key, m.id) AS target_entity,
  labels(m) AS target_labels,
  r.timestamp AS timestamp,
  r.source_id AS source_id,
  r.source_type AS source_type,
  r.confidence AS confidence,
  r.evidence_text AS evidence_text
ORDER BY r.timestamp ASC
LIMIT $limit
""".strip(),
    ),
    "who_supported_technology": CypherPrototype(
        name="who_supported_technology",
        description=(
            "Find people who advocated for a given technology within a time range, "
            "ordered chronologically."
        ),
        parameters=("technology_name", "start_time", "end_time", "limit"),
        query="""
MATCH (p:Person)-[r:ADVOCATED_FOR]->(t:Technology)
WHERE toLower(t.name) CONTAINS toLower($technology_name)
  AND ($start_time IS NULL OR r.timestamp >= $start_time)
  AND ($end_time IS NULL OR r.timestamp <= $end_time)
RETURN
  p.id AS person_id,
  p.name AS person_name,
  p.role AS person_role,
  t.name AS technology_name,
  r.timestamp AS timestamp,
  r.source_id AS source_id,
  r.evidence_text AS evidence_text
ORDER BY r.timestamp ASC
LIMIT $limit
""".strip(),
    ),
    "decision_rationale": CypherPrototype(
        name="decision_rationale",
        description=(
            "Collect pro/con arguments and raised concerns surrounding a technology "
            "or decision in chronological order (useful for 'why' questions)."
        ),
        parameters=("topic_name", "start_time", "end_time", "limit"),
        query="""
MATCH (p:Person)-[r:ADVOCATED_FOR|ARGUED_AGAINST|RAISED_CONCERN]->(target)
WHERE (target:Technology OR target:Decision OR target:Concern)
  AND toLower(coalesce(target.name, target.title, '')) CONTAINS toLower($topic_name)
  AND ($start_time IS NULL OR r.timestamp >= $start_time)
  AND ($end_time IS NULL OR r.timestamp <= $end_time)
RETURN
  p.name AS person_name,
  type(r) AS stance_or_action,
  coalesce(target.name, target.title) AS topic,
  labels(target) AS topic_labels,
  r.timestamp AS timestamp,
  r.source_id AS source_id,
  r.confidence AS confidence,
  r.evidence_text AS evidence_text
ORDER BY r.timestamp ASC
LIMIT $limit
""".strip(),
    ),
    "person_opinion_shift": CypherPrototype(
        name="person_opinion_shift",
        description=(
            "Track a person's stance changes (ADVOCATED_FOR vs ARGUED_AGAINST) "
            "toward a technology or decision over time."
        ),
        parameters=("person_name", "topic_name", "start_time", "end_time"),
        query="""
MATCH (p:Person)-[r:ADVOCATED_FOR|ARGUED_AGAINST]->(target)
WHERE toLower(p.name) CONTAINS toLower($person_name)
  AND ($topic_name IS NULL OR toLower(coalesce(target.name, target.title, '')) CONTAINS toLower($topic_name))
  AND ($start_time IS NULL OR r.timestamp >= $start_time)
  AND ($end_time IS NULL OR r.timestamp <= $end_time)
RETURN
  p.name AS person_name,
  type(r) AS stance,
  coalesce(target.name, target.title) AS topic,
  r.timestamp AS timestamp,
  r.valid_from AS valid_from,
  r.valid_to AS valid_to,
  r.source_id AS source_id,
  r.evidence_text AS evidence_text
ORDER BY r.timestamp ASC
""".strip(),
    ),
    "implementation_trail": CypherPrototype(
        name="implementation_trail",
        description=(
            "Trace commits and Jira tickets that implemented a decision or technology "
            "within a given time window, sorted chronologically."
        ),
        parameters=("topic_name", "start_time", "end_time", "limit"),
        query="""
MATCH (p:Person)-[r1:COMMITTED_CODE|CREATED_TICKET]->(artifact)-[r2:IMPLEMENTED|MENTIONS]->(target)
WHERE (target:Decision OR target:Technology)
  AND toLower(coalesce(target.name, target.title, '')) CONTAINS toLower($topic_name)
  AND ($start_time IS NULL OR r1.timestamp >= $start_time)
  AND ($end_time IS NULL OR r1.timestamp <= $end_time)
RETURN
  p.name AS author,
  labels(artifact) AS artifact_type,
  coalesce(artifact.commit_hash, artifact.ticket_key, artifact.id) AS artifact_id,
  coalesce(artifact.message, artifact.title, '') AS artifact_summary,
  type(r2) AS link_type,
  coalesce(target.name, target.title) AS target_name,
  r1.timestamp AS timestamp,
  r1.source_id AS source_id
ORDER BY r1.timestamp ASC
LIMIT $limit
""".strip(),
    ),
}


def list_prototype_names() -> list[str]:
    """Return all available prototype query names."""
    return list(CYPHER_PROTOTYPES.keys())


def get_cypher_prototype(name: str) -> CypherPrototype:
    """Fetch a CypherPrototype by name or raise ValueError if unknown."""
    if name not in CYPHER_PROTOTYPES:
        available = ", ".join(list_prototype_names())
        raise ValueError(f"Unknown Cypher prototype '{name}'. Available: {available}")
    return CYPHER_PROTOTYPES[name]


def is_read_only_cypher(query: str) -> bool:
    """Return True if a Cypher query contains no mutating or admin clauses."""
    if not query or not query.strip():
        return False
    return _FORBIDDEN_WRITE_PATTERN.search(query) is None
