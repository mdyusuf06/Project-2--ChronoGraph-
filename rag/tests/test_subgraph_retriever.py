"""Unit and API tests for Day 16 Subgraph retrieval and normalization."""

from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.rag.cypher_generator import generate_cypher
from app.retrieval.neo4j_retriever import Neo4jRetriever
from app.retrieval.subgraph_retriever import (
    SubgraphRetriever,
    build_subgraph_from_records,
    filter_subgraph_by_labels,
)
from main import app


def test_build_subgraph_deduplicates_nodes_and_edges() -> None:
    """Repeated entities and duplicate edges collapse cleanly into unique items."""
    records = [
        {
            "source_node_id": "person_alice",
            "source_entity": "Alice",
            "source_labels": ["Person"],
            "relation": "RAISED_CONCERN",
            "target_node_id": "concern_aws",
            "target_entity": "High AWS Egress Cost",
            "target_labels": ["Concern"],
            "timestamp": "2023-02-10T09:30:00Z",
            "source_id": "slack_101",
            "confidence": 0.95,
        },
        {
            "source_node_id": "person_alice",
            "source_entity": "Alice",
            "source_labels": ["Person"],
            "relation": "ADVOCATED_FOR",
            "target_node_id": "tech_gcp",
            "target_entity": "GCP",
            "target_labels": ["Technology"],
            "timestamp": "2023-03-05T14:00:00Z",
            "source_id": "slack_145",
            "confidence": 0.94,
        },
        # Exact duplicate edge
        {
            "source_node_id": "person_alice",
            "source_entity": "Alice",
            "source_labels": ["Person"],
            "relation": "ADVOCATED_FOR",
            "target_node_id": "tech_gcp",
            "target_entity": "GCP",
            "target_labels": ["Technology"],
            "timestamp": "2023-03-05T14:00:00Z",
            "source_id": "slack_145",
            "confidence": 0.94,
        },
    ]

    subgraph = build_subgraph_from_records(records)
    node_ids = [node.id for node in subgraph.nodes]
    assert len(node_ids) == 3
    assert node_ids.count("person_alice") == 1
    assert len(subgraph.edges) == 2


def test_build_subgraph_supports_prototype_projection_shapes() -> None:
    """Normalizes who_supported_technology, decision_rationale, and implementation_trail rows."""
    records = [
        {
            "person_id": "person_alice",
            "person_name": "Alice",
            "person_role": "Staff Engineer",
            "technology_name": "GCP",
            "timestamp": "2023-03-05T14:00:00Z",
            "source_id": "slack_145",
        },
        {
            "person_name": "Bob",
            "stance_or_action": "ARGUED_AGAINST",
            "topic": "GCP",
            "topic_labels": ["Technology"],
            "timestamp": "2023-03-06T11:15:00Z",
            "source_id": "slack_152",
        },
        {
            "author": "Bob",
            "artifact_type": ["Commit"],
            "artifact_id": "a1b2c3",
            "artifact_summary": "Provision GKE",
            "link_type": "IMPLEMENTED",
            "target_name": "Migrate to GCP",
            "timestamp": "2023-05-18T16:40:00Z",
            "source_id": "git_a1b2c3",
        },
    ]

    subgraph = build_subgraph_from_records(records)
    assert len(subgraph.nodes) >= 4
    assert len(subgraph.edges) == 3
    relations = {edge.relation for edge in subgraph.edges}
    assert {"ADVOCATED_FOR", "ARGUED_AGAINST", "IMPLEMENTED"} == relations


def test_subgraph_retriever_and_neighbor_lookup_with_mock_fallback() -> None:
    """SubgraphRetriever returns populated nodes and edges for GCP and Alice."""
    mock_client = MagicMock()
    mock_client.execute_read.return_value = []
    retriever = SubgraphRetriever(
        retriever=Neo4jRetriever(client=mock_client, allow_mock_fallback=True)
    )

    generated = generate_cypher("Why did we migrate from AWS to GCP in 2023?", use_llm=False)
    output = retriever.retrieve_subgraph(generated)
    assert output.retrieval.source == "mock"
    assert len(output.subgraph.nodes) >= 2
    assert len(output.subgraph.edges) >= 1

    neighbors = retriever.get_entity_neighbors("Alice")
    assert any(node.name == "Alice" for node in neighbors.subgraph.nodes)
    assert len(neighbors.subgraph.edges) >= 2


def test_filter_subgraph_by_labels_drops_dangling_edges() -> None:
    """Filtering nodes by label also removes edges whose endpoints were excluded."""
    mock_client = MagicMock()
    mock_client.execute_read.return_value = []
    retriever = SubgraphRetriever(
        retriever=Neo4jRetriever(client=mock_client, allow_mock_fallback=True)
    )
    neighbors = retriever.get_entity_neighbors("GCP").subgraph

    filtered = filter_subgraph_by_labels(neighbors, {"Person", "Technology"})
    assert all(node.label in {"Person", "Technology"} for node in filtered.nodes)
    kept_ids = {node.id for node in filtered.nodes}
    assert all(
        edge.source in kept_ids and edge.target in kept_ids
        for edge in filtered.edges
    )


def test_ask_endpoint_now_returns_populated_subgraph() -> None:
    """POST /ask returns non-empty subgraph nodes and edges for GCP 2023 query."""
    client = TestClient(app)
    response = client.post(
        "/ask",
        json={"question": "Who supported the GCP migration in 2023?"},
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data["subgraph"]["nodes"]) >= 2
    assert len(data["subgraph"]["edges"]) >= 1
