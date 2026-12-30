"""Unit tests for Day 15 Neo4j Cypher retrieval and AWS-to-GCP mock fallback."""

from unittest.mock import MagicMock

import pytest

from app.database import Neo4jConnectionError, ReadOnlyQueryError
from app.rag.cypher_generator import GeneratedCypher, generate_cypher
from app.retrieval.mock_data import MOCK_GRAPH_EVENTS, query_mock_events
from app.retrieval.neo4j_retriever import Neo4jRetriever


def test_mock_dataset_has_chronological_aws_to_gcp_events() -> None:
    """Mock dataset provides rich AWS-to-GCP 2023 migration evidence."""
    assert len(MOCK_GRAPH_EVENTS) >= 8
    rows = query_mock_events(
        entities=["GCP"],
        start_time="2023-01-01T00:00:00Z",
        end_time="2023-12-31T23:59:59Z",
        intent="who",
    )
    assert rows
    timestamps = [row["timestamp"] for row in rows]
    assert timestamps == sorted(timestamps)
    assert any(row["author"] == "Alice" for row in rows)


def test_mock_dataset_filters_by_time_window_and_ticket() -> None:
    """Time window and entity filtering isolate matching events accurately."""
    feb_rows = query_mock_events(
        start_time="2023-02-01T00:00:00Z",
        end_time="2023-02-28T23:59:59Z",
    )
    assert len(feb_rows) == 2
    assert all(row["timestamp"].startswith("2023-02-") for row in feb_rows)

    ticket_rows = query_mock_events(entities=["INFRA-204"])
    assert len(ticket_rows) >= 2
    assert any(row["source_id"] == "jira_infra_204" for row in ticket_rows)


def test_retriever_uses_live_neo4j_when_records_returned() -> None:
    """When Neo4j returns rows, RetrievalResult reports source='neo4j'."""
    mock_client = MagicMock()
    mock_client.execute_read.return_value = [
        {"person_name": "Alice", "timestamp": "2023-03-05T14:00:00Z", "source_id": "slack_145"}
    ]
    generated = generate_cypher("Who supported GCP in 2023?", use_llm=False)

    retriever = Neo4jRetriever(client=mock_client)
    result = retriever.retrieve(generated)

    assert result.source == "neo4j"
    assert result.fallback_reason is None
    assert len(result.records) == 1
    mock_client.execute_read.assert_called_once()


def test_retriever_falls_back_to_mock_when_neo4j_is_offline() -> None:
    """Connection failures fall back cleanly to the AWS-to-GCP mock dataset."""
    mock_client = MagicMock()
    mock_client.execute_read.side_effect = Neo4jConnectionError("Neo4j offline")
    generated = generate_cypher("Why did we migrate from AWS to GCP in 2023?", use_llm=False)

    retriever = Neo4jRetriever(client=mock_client, allow_mock_fallback=True)
    result = retriever.retrieve(generated)

    assert result.source == "mock"
    assert result.fallback_reason is not None and "Neo4j unavailable" in result.fallback_reason
    assert len(result.records) > 0


def test_retriever_falls_back_to_mock_when_neo4j_is_empty() -> None:
    """Empty Neo4j results fall back to mock data before ingestion/extraction is ready."""
    mock_client = MagicMock()
    mock_client.execute_read.return_value = []
    generated = generate_cypher("Who supported GCP in 2023?", use_llm=False)

    retriever = Neo4jRetriever(client=mock_client, allow_mock_fallback=True)
    result = retriever.retrieve(generated)

    assert result.source == "mock"
    assert "no matching records" in (result.fallback_reason or "")
    assert len(result.records) > 0


def test_retriever_blocks_unsafe_cypher_even_with_mock_fallback() -> None:
    """Mutating Cypher queries raise ReadOnlyQueryError immediately."""
    mock_client = MagicMock()
    unsafe = GeneratedCypher(cypher="MATCH (n) DELETE n")
    retriever = Neo4jRetriever(client=mock_client, allow_mock_fallback=True)

    with pytest.raises(ReadOnlyQueryError):
        retriever.retrieve(unsafe)
    mock_client.execute_read.assert_not_called()


def test_retrieve_with_prototype_executes_named_day5_query() -> None:
    """retrieve_with_prototype binds parameters and executes safely."""
    mock_client = MagicMock()
    mock_client.execute_read.return_value = []

    retriever = Neo4jRetriever(client=mock_client, allow_mock_fallback=True)
    result = retriever.retrieve_with_prototype(
        "who_supported_technology",
        {"technology_name": "GCP"},
    )
    assert result.source == "mock"
    assert "ADVOCATED_FOR" in result.cypher_used
    mock_client.execute_read.assert_called_once()
