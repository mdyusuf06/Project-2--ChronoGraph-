"""Subgraph extraction and deduplication for ChronoGraph Temporal RAG.

Transforms raw Neo4j or mock graph records into normalized, deduplicated
`Subgraph(nodes, edges)` payloads aligned with the shared `/ask` contract.
"""

from dataclasses import dataclass
import re
from typing import Any

from app.rag.cypher_generator import GeneratedCypher
from app.retrieval.neo4j_retriever import Neo4jRetriever, RetrievalResult
from app.retrieval.temporal_sorter import (
    sort_events_chronologically,
    sort_subgraph_chronologically,
)
from app.schemas import GraphEdge, GraphNode, QueryUnderstanding, Subgraph, TimeRange

_SLUG_PATTERN = re.compile(r"[^a-z0-9]+")


@dataclass(frozen=True)
class SubgraphRetrievalOutput:
    """Combined retrieval records and normalized Subgraph output."""

    subgraph: Subgraph
    retrieval: RetrievalResult


def _slugify(prefix: str, value: str) -> str:
    """Create a deterministic fallback node ID when Neo4j IDs are absent."""
    slug = _SLUG_PATTERN.sub("_", value.strip().lower()).strip("_")
    return f"{prefix}_{slug or 'unknown'}"


def _first_label(raw_labels: Any, default: str = "Entity") -> str:
    """Extract a single primary label from a string or list of labels."""
    if isinstance(raw_labels, str) and raw_labels.strip():
        return raw_labels.strip()
    if isinstance(raw_labels, (list, tuple)) and raw_labels:
        first = str(raw_labels[0]).strip()
        if first:
            return first
    return default


def _extract_edge_endpoints(
    record: dict[str, Any],
) -> tuple[GraphNode, GraphNode, GraphEdge] | None:
    """Normalize one raw record dict into (source_node, target_node, edge)."""
    timestamp = record.get("timestamp")
    source_id = record.get("source_id")
    confidence = record.get("confidence")

    edge_props: dict[str, Any] = {}
    for prop in ("source_type", "author", "url", "evidence_text", "valid_from", "valid_to"):
        if record.get(prop) is not None:
            edge_props[prop] = record[prop]

    # Case 1: Standard entity_timeline / mock_data row
    if "source_entity" in record and "target_entity" in record:
        src_name = str(record["source_entity"])
        tgt_name = str(record["target_entity"])
        src_label = _first_label(record.get("source_labels"), "Entity")
        tgt_label = _first_label(record.get("target_labels"), "Entity")
        relation = str(record.get("relation") or "RELATED_TO")

        src_id = str(record.get("source_node_id") or _slugify(src_label.lower(), src_name))
        tgt_id = str(record.get("target_node_id") or _slugify(tgt_label.lower(), tgt_name))

        return (
            GraphNode(
                id=src_id,
                label=src_label,
                name=src_name,
                timestamp=timestamp,
                source_id=source_id,
            ),
            GraphNode(
                id=tgt_id,
                label=tgt_label,
                name=tgt_name,
                timestamp=timestamp,
                source_id=source_id,
            ),
            GraphEdge(
                source=src_id,
                target=tgt_id,
                relation=relation,
                timestamp=timestamp,
                source_id=source_id,
                confidence=confidence,
                properties=edge_props,
            ),
        )

    # Case 2: who_supported_technology prototype row
    if "person_name" in record and "technology_name" in record:
        p_name = str(record["person_name"])
        t_name = str(record["technology_name"])
        p_id = str(record.get("person_id") or _slugify("person", p_name))
        t_id = _slugify("technology", t_name)
        p_props = {"role": record["person_role"]} if record.get("person_role") else {}

        return (
            GraphNode(
                id=p_id,
                label="Person",
                name=p_name,
                timestamp=timestamp,
                source_id=source_id,
                properties=p_props,
            ),
            GraphNode(
                id=t_id,
                label="Technology",
                name=t_name,
                timestamp=timestamp,
                source_id=source_id,
            ),
            GraphEdge(
                source=p_id,
                target=t_id,
                relation="ADVOCATED_FOR",
                timestamp=timestamp,
                source_id=source_id,
                confidence=confidence,
                properties=edge_props,
            ),
        )

    # Case 3: decision_rationale / person_opinion_shift prototype row
    if "person_name" in record and "topic" in record:
        p_name = str(record["person_name"])
        topic = str(record["topic"])
        topic_label = _first_label(record.get("topic_labels"), "Decision")
        relation = str(record.get("stance_or_action") or record.get("stance") or "RELATED_TO")
        p_id = _slugify("person", p_name)
        t_id = _slugify(topic_label.lower(), topic)

        return (
            GraphNode(
                id=p_id,
                label="Person",
                name=p_name,
                timestamp=timestamp,
                source_id=source_id,
            ),
            GraphNode(
                id=t_id,
                label=topic_label,
                name=topic,
                timestamp=timestamp,
                source_id=source_id,
            ),
            GraphEdge(
                source=p_id,
                target=t_id,
                relation=relation,
                timestamp=timestamp,
                source_id=source_id,
                confidence=confidence,
                properties=edge_props,
            ),
        )

    # Case 4: implementation_trail prototype row
    if "author" in record and "artifact_id" in record and "target_name" in record:
        author = str(record["author"])
        artifact_id = str(record["artifact_id"])
        artifact_label = _first_label(record.get("artifact_type"), "Commit")
        target_name = str(record["target_name"])
        relation = str(record.get("link_type") or "IMPLEMENTED")

        art_node_id = _slugify(artifact_label.lower(), artifact_id)
        tgt_node_id = _slugify("decision", target_name)
        art_props: dict[str, Any] = {"author": author}
        if record.get("artifact_summary"):
            art_props["summary"] = record["artifact_summary"]

        return (
            GraphNode(
                id=art_node_id,
                label=artifact_label,
                name=artifact_id,
                timestamp=timestamp,
                source_id=source_id,
                properties=art_props,
            ),
            GraphNode(
                id=tgt_node_id,
                label="Decision",
                name=target_name,
                timestamp=timestamp,
                source_id=source_id,
            ),
            GraphEdge(
                source=art_node_id,
                target=tgt_node_id,
                relation=relation,
                timestamp=timestamp,
                source_id=source_id,
                confidence=confidence,
                properties=edge_props,
            ),
        )

    return None


def build_subgraph_from_records(records: list[dict[str, Any]]) -> Subgraph:
    """Convert retrieved graph records into a deduplicated Subgraph."""
    nodes_by_id: dict[str, GraphNode] = {}
    edges_seen: set[tuple[str, str, str, str | None, str | None]] = set()
    edges: list[GraphEdge] = []

    for record in records:
        extracted = _extract_edge_endpoints(record)
        if extracted is None:
            continue
        src_node, tgt_node, edge = extracted

        for node in (src_node, tgt_node):
            if node.id not in nodes_by_id:
                nodes_by_id[node.id] = node
            elif node.properties:
                merged = {**nodes_by_id[node.id].properties, **node.properties}
                nodes_by_id[node.id] = nodes_by_id[node.id].model_copy(
                    update={"properties": merged}
                )

        edge_key = (
            edge.source,
            edge.target,
            edge.relation,
            edge.timestamp,
            edge.source_id,
        )
        if edge_key not in edges_seen:
            edges_seen.add(edge_key)
            edges.append(edge)

    return Subgraph(nodes=list(nodes_by_id.values()), edges=edges)


def filter_subgraph_by_labels(subgraph: Subgraph, allowed_labels: set[str]) -> Subgraph:
    """Filter a Subgraph to nodes matching allowed_labels and their connecting edges."""
    if not allowed_labels:
        return subgraph

    normalized = {label.lower() for label in allowed_labels}
    kept_nodes = [n for n in subgraph.nodes if n.label.lower() in normalized]
    kept_ids = {n.id for n in kept_nodes}
    kept_edges = [
        e for e in subgraph.edges if e.source in kept_ids and e.target in kept_ids
    ]
    return Subgraph(nodes=kept_nodes, edges=kept_edges)


class SubgraphRetriever:
    """Coordinates Cypher execution and Subgraph normalization."""

    def __init__(self, retriever: Neo4jRetriever | None = None) -> None:
        self._retriever = retriever or Neo4jRetriever()

    def retrieve_subgraph(
        self,
        generated: GeneratedCypher,
        limit: int = 25,
    ) -> SubgraphRetrievalOutput:
        """Execute generated Cypher and return chronologically sorted records and Subgraph."""
        retrieval = self._retriever.retrieve(generated, limit=limit)
        sorted_records = sort_events_chronologically(retrieval.records, ascending=True)
        sorted_retrieval = RetrievalResult(
            records=sorted_records,
            source=retrieval.source,
            cypher_used=retrieval.cypher_used,
            parameters=retrieval.parameters,
            fallback_reason=retrieval.fallback_reason,
        )
        subgraph = sort_subgraph_chronologically(
            build_subgraph_from_records(sorted_records),
            ascending=True,
        )
        return SubgraphRetrievalOutput(subgraph=subgraph, retrieval=sorted_retrieval)

    def get_entity_neighbors(
        self,
        entity_name: str,
        start_time: str | None = None,
        end_time: str | None = None,
        limit: int = 25,
    ) -> SubgraphRetrievalOutput:
        """Retrieve a 1-hop temporal subgraph centered on a specific entity."""
        from app.retrieval.cypher_prototypes import get_cypher_prototype

        prototype = get_cypher_prototype("entity_timeline")
        generated = GeneratedCypher(
            cypher=prototype.query,
            parameters={
                "entity_name": entity_name,
                "start_time": start_time,
                "end_time": end_time,
                "limit": limit,
            },
            understanding=QueryUnderstanding(
                entities=[entity_name] if entity_name else [],
                time_range=TimeRange(start=start_time, end=end_time),
                intent="general",
            ),
            mode="template",
            prototype_name=prototype.name,
        )
        return self.retrieve_subgraph(generated, limit=limit)
