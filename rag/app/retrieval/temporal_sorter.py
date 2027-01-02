"""Chronological timestamp parsing and event sorting for ChronoGraph Temporal RAG.

Normalizes ISO-8601 timestamps across time zones into UTC and orders retrieved
graph records, subgraph edges, and monthly buckets from earliest to latest.
"""

from datetime import datetime, timezone
from typing import Any

from app.schemas import GraphEdge, Subgraph

_MAX_UTC = datetime.max.replace(tzinfo=timezone.utc)
_MIN_UTC = datetime.min.replace(tzinfo=timezone.utc)


def parse_timestamp(value: Any) -> datetime | None:
    """Parse an ISO timestamp string or Neo4j temporal value into UTC datetime."""
    if value is None:
        return None

    # Support Neo4j temporal objects that expose to_native()
    if hasattr(value, "to_native") and callable(value.to_native):
        value = value.to_native()

    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)

    text = str(value).strip()
    if not text:
        return None

    if text.endswith("Z"):
        text = text[:-1] + "+00:00"

    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None

    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _record_sort_key(
    record: dict[str, Any],
    ascending: bool,
) -> tuple[int, datetime, str, str]:
    """Build a deterministic sort key placing missing timestamps last."""
    parsed = parse_timestamp(record.get("timestamp")) or parse_timestamp(
        record.get("valid_from")
    )
    source_id = str(record.get("source_id") or "")
    relation = str(record.get("relation") or record.get("stance_or_action") or "")

    if parsed is None:
        sentinel = _MAX_UTC if ascending else _MIN_UTC
        return (1, sentinel, source_id, relation)
    return (0, parsed, source_id, relation)


def sort_events_chronologically(
    records: list[dict[str, Any]],
    ascending: bool = True,
) -> list[dict[str, Any]]:
    """Return a new list of event dicts sorted chronologically by timestamp."""
    if not records:
        return []

    if ascending:
        return sorted(records, key=lambda rec: _record_sort_key(rec, ascending=True))

    dated = [r for r in records if _record_sort_key(r, ascending=False)[0] == 0]
    undated = [r for r in records if _record_sort_key(r, ascending=False)[0] == 1]
    dated.sort(key=lambda rec: _record_sort_key(rec, ascending=False), reverse=True)
    return dated + undated


def _edge_sort_key(edge: GraphEdge) -> tuple[int, datetime, str, str]:
    """Sort key for GraphEdge items placing dateless edges last."""
    parsed = parse_timestamp(edge.timestamp)
    if parsed is None:
        return (1, _MAX_UTC, edge.source_id or "", edge.relation)
    return (0, parsed, edge.source_id or "", edge.relation)


def sort_subgraph_chronologically(
    subgraph: Subgraph,
    ascending: bool = True,
) -> Subgraph:
    """Return a Subgraph copy with edges sorted chronologically."""
    if ascending:
        sorted_edges = sorted(subgraph.edges, key=_edge_sort_key)
    else:
        dated = [e for e in subgraph.edges if parse_timestamp(e.timestamp) is not None]
        undated = [e for e in subgraph.edges if parse_timestamp(e.timestamp) is None]
        dated.sort(key=_edge_sort_key, reverse=True)
        sorted_edges = dated + undated

    return Subgraph(nodes=list(subgraph.nodes), edges=sorted_edges)


def group_events_by_month(
    records: list[dict[str, Any]],
) -> dict[str, list[dict[str, Any]]]:
    """Sort events chronologically and group them into 'YYYY-MM' buckets."""
    ordered = sort_events_chronologically(records, ascending=True)
    buckets: dict[str, list[dict[str, Any]]] = {}
    for record in ordered:
        parsed = parse_timestamp(record.get("timestamp")) or parse_timestamp(
            record.get("valid_from")
        )
        key = parsed.strftime("%Y-%m") if parsed is not None else "unknown"
        buckets.setdefault(key, []).append(record)
    return buckets


def format_timeline_context(records: list[dict[str, Any]]) -> str:
    """Format chronologically sorted events into a readable evidence timeline."""
    ordered = sort_events_chronologically(records, ascending=True)
    if not ordered:
        return "No matching temporal graph events found."

    lines: list[str] = []
    for idx, rec in enumerate(ordered, start=1):
        ts = rec.get("timestamp") or rec.get("valid_from") or "unknown-time"
        src_id = rec.get("source_id") or "unknown-source"
        src = rec.get("source_entity") or rec.get("person_name") or rec.get("author") or "Unknown"
        rel = rec.get("relation") or rec.get("stance_or_action") or rec.get("stance") or "RELATED_TO"
        tgt = (
            rec.get("target_entity")
            or rec.get("technology_name")
            or rec.get("topic")
            or rec.get("target_name")
            or "Unknown"
        )
        evidence = rec.get("evidence_text") or rec.get("artifact_summary") or ""
        detail = f" — {evidence}" if evidence else ""
        lines.append(f"{idx}. [{ts}] ({src_id}) {src} -[{rel}]-> {tgt}{detail}")
    return "\n".join(lines)
