from datetime import datetime, timezone
from typing import Any, Optional, Union

from loguru import logger
from neo4j import Driver
from pydantic import BaseModel, Field

from config.settings import get_settings
from graph_ml.neo4j.connection import get_driver

_UTC_MIN = datetime.min.replace(tzinfo=timezone.utc)


def _normalize_iso_timestamp(value: Optional[Union[datetime, str]]) -> Optional[str]:
    """Normalize a datetime or ISO string into a UTC ISO-8601 string."""
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        dt = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat()


def _parse_sort_key(timestamp: Optional[str]) -> datetime:
    """Parse an ISO timestamp string for chronological sorting."""
    if not timestamp:
        return _UTC_MIN
    try:
        dt = datetime.fromisoformat(str(timestamp).replace("Z", "+00:00"))
        return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)
    except Exception:
        return _UTC_MIN


class SubgraphEdge(BaseModel):
    """Directed temporal relationship edge with forensic provenance."""

    source: str
    source_type: str
    relation: str
    target: str
    target_type: str
    timestamp: Optional[str] = None
    source_id: str = ""
    confidence: float = 1.0
    evidence: str = ""


class SubgraphResult(BaseModel):
    """Extracted entity-centered subgraph and chronological time bounds."""

    entity: str
    nodes: list[dict[str, Any]] = Field(default_factory=list)
    edges: list[SubgraphEdge] = Field(default_factory=list)
    time_range: dict[str, Optional[str]] = Field(
        default_factory=lambda: {"earliest": None, "latest": None}
    )


class SubgraphExtractor:
    """Extracts time-bounded, multi-hop subgraphs around a target entity from Neo4j."""

    def __init__(
        self,
        driver: Optional[Driver] = None,
        database: Optional[str] = None,
    ):
        self.driver = driver or get_driver()
        self.database = database or get_settings().neo4j_database

    def extract(
        self,
        entity_name: str,
        start_time: Optional[Union[datetime, str]] = None,
        end_time: Optional[Union[datetime, str]] = None,
        hops: int = 1,
        limit: int = 100,
    ) -> SubgraphResult:
        """
        Extract an entity-centered subgraph filtered by an optional UTC time window.

        Args:
            entity_name: Partial or full entity name to anchor the neighborhood search.
            start_time: Inclusive lower bound (datetime or ISO-8601 string).
            end_time: Inclusive upper bound (datetime or ISO-8601 string).
            hops: Traversal depth between 1 and 3.
            limit: Maximum number of edges returned (1 to 500).
        """
        if not entity_name or not entity_name.strip():
            raise ValueError("entity_name must not be empty")
        if not 1 <= hops <= 3:
            raise ValueError("hops must be between 1 and 3")
        if not 1 <= limit <= 500:
            raise ValueError("limit must be between 1 and 500")

        start_iso = _normalize_iso_timestamp(start_time)
        end_iso = _normalize_iso_timestamp(end_time)

        # hops is validated as an integer in [1, 3] because Cypher path bounds must be literals.
        # Timestamps are stored as UTC ISO-8601 strings, so string comparisons preserve order.
        query = f"""
        MATCH path = (seed)-[rels*1..{hops}]-(neighbor)
        WHERE toLower(seed.name) CONTAINS toLower($entity_name)
        UNWIND rels AS r
        WITH startNode(r) AS s, r, endNode(r) AS o
        WHERE ($start_time IS NULL OR r.timestamp >= $start_time)
          AND ($end_time IS NULL OR r.timestamp <= $end_time)
        RETURN DISTINCT
            s.name AS source,
            coalesce(labels(s)[0], 'Entity') AS source_type,
            type(r) AS relation,
            o.name AS target,
            coalesce(labels(o)[0], 'Entity') AS target_type,
            r.timestamp AS timestamp,
            coalesce(r.source_id, '') AS source_id,
            coalesce(r.confidence, 1.0) AS confidence,
            coalesce(r.evidence, '') AS evidence
        LIMIT $limit
        """

        with self.driver.session(database=self.database) as session:
            result = session.run(
                query,
                entity_name=entity_name.strip(),
                start_time=start_iso,
                end_time=end_iso,
                limit=limit,
            )
            records = [dict(row) for row in result]

        edges: list[SubgraphEdge] = []
        seen_edges: set[tuple[str, str, str, Optional[str], str]] = set()
        nodes_map: dict[tuple[str, str], dict[str, str]] = {}

        for row in records:
            # Convert Neo4j temporal driver objects to ISO strings when needed.
            ts = row.get("timestamp")
            if hasattr(ts, "to_native"):
                ts = ts.to_native().isoformat()
            elif ts is not None:
                ts = str(ts)

            # Deduplicate identical edges returned across overlapping multi-hop paths.
            dedup_key = (
                row["source"],
                row["relation"],
                row["target"],
                ts,
                row.get("source_id", ""),
            )
            if dedup_key in seen_edges:
                continue
            seen_edges.add(dedup_key)

            edge = SubgraphEdge(
                source=row["source"],
                source_type=row["source_type"],
                relation=row["relation"],
                target=row["target"],
                target_type=row["target_type"],
                timestamp=ts,
                source_id=row.get("source_id", ""),
                confidence=float(row.get("confidence", 1.0)),
                evidence=row.get("evidence", ""),
            )
            edges.append(edge)

            nodes_map[(edge.source, edge.source_type)] = {
                "name": edge.source,
                "type": edge.source_type,
            }
            nodes_map[(edge.target, edge.target_type)] = {
                "name": edge.target,
                "type": edge.target_type,
            }

        edges.sort(key=lambda e: _parse_sort_key(e.timestamp))
        # Exclude sentinel _UTC_MIN values when reporting observed time bounds.
        valid_timestamps = [e.timestamp for e in edges if _parse_sort_key(e.timestamp) != _UTC_MIN]

        logger.info(
            f"✅ Extracted {len(edges)} edges and {len(nodes_map)} nodes for '{entity_name.strip()}'"
        )

        return SubgraphResult(
            entity=entity_name.strip(),
            nodes=list(nodes_map.values()),
            edges=edges,
            time_range={
                "earliest": valid_timestamps[0] if valid_timestamps else None,
                "latest": valid_timestamps[-1] if valid_timestamps else None,
            },
        )

    @staticmethod
    def format_timeline(subgraph: SubgraphResult) -> str:
        """Render a SubgraphResult as a chronological evidence block for LLM synthesis."""
        if not subgraph.edges:
            return f"No temporal relationships found for '{subgraph.entity}'."

        lines = [f"Timeline for '{subgraph.entity}' ({len(subgraph.edges)} events):"]
        for edge in subgraph.edges:
            ts_label = edge.timestamp or "unknown-time"
            evidence_suffix = f' | evidence: "{edge.evidence}"' if edge.evidence else ""
            lines.append(
                f"- [{ts_label}] ({edge.source_type}:{edge.source}) "
                f"-[{edge.relation}]-> ({edge.target_type}:{edge.target}) "
                f"[source={edge.source_id}, conf={edge.confidence:.2f}]{evidence_suffix}"
            )
        return "\n".join(lines)
