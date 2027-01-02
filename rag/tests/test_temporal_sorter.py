"""Unit tests for Day 17 chronological event sorting and timeline formatting."""

from datetime import timezone

from app.retrieval.temporal_sorter import (
    format_timeline_context,
    group_events_by_month,
    parse_timestamp,
    sort_events_chronologically,
    sort_subgraph_chronologically,
)
from app.schemas import GraphEdge, GraphNode, Subgraph


def test_parse_timestamp_handles_utc_offsets_dates_and_invalid() -> None:
    """ISO strings with Z, timezone offsets, and date-only strings normalize to UTC."""
    utc_dt = parse_timestamp("2023-03-05T14:00:00Z")
    assert utc_dt is not None
    assert utc_dt.tzinfo == timezone.utc
    assert utc_dt.hour == 14

    ist_dt = parse_timestamp("2023-03-05T15:00:00+05:30")
    assert ist_dt is not None
    assert ist_dt.tzinfo == timezone.utc
    assert ist_dt.hour == 9 and ist_dt.minute == 30
    assert ist_dt < utc_dt

    date_only = parse_timestamp("2023-02-10")
    assert date_only is not None and date_only.month == 2 and date_only.day == 10

    assert parse_timestamp(None) is None
    assert parse_timestamp("not-a-date") is None


def test_sort_events_chronologically_orders_shuffled_records_and_undated_last() -> None:
    """Shuffled events sort earliest-to-latest with missing timestamps at the end."""
    shuffled = [
        {"source_id": "s_may", "timestamp": "2023-05-18T16:40:00Z", "relation": "COMMITTED_CODE"},
        {"source_id": "s_none", "timestamp": None, "relation": "MENTIONS"},
        {"source_id": "s_feb", "timestamp": "2023-02-10T09:30:00Z", "relation": "RAISED_CONCERN"},
        {"source_id": "s_mar_ist", "timestamp": "2023-03-05T15:00:00+05:30", "relation": "ADVOCATED_FOR"},
        {"source_id": "s_mar_utc", "timestamp": "2023-03-05T14:00:00Z", "relation": "ADVOCATED_FOR"},
    ]

    asc = sort_events_chronologically(shuffled, ascending=True)
    assert [r["source_id"] for r in asc] == [
        "s_feb",
        "s_mar_ist",
        "s_mar_utc",
        "s_may",
        "s_none",
    ]

    desc = sort_events_chronologically(shuffled, ascending=False)
    assert [r["source_id"] for r in desc] == [
        "s_may",
        "s_mar_utc",
        "s_mar_ist",
        "s_feb",
        "s_none",
    ]


def test_sort_subgraph_chronologically_orders_edges() -> None:
    """Subgraph edges are sorted earliest-to-latest while preserving all nodes."""
    subgraph = Subgraph(
        nodes=[
            GraphNode(id="p1", label="Person", name="Alice"),
            GraphNode(id="t1", label="Technology", name="GCP"),
        ],
        edges=[
            GraphEdge(source="p1", target="t1", relation="COMMITTED_CODE", timestamp="2023-05-18T16:40:00Z", source_id="g1"),
            GraphEdge(source="p1", target="t1", relation="ADVOCATED_FOR", timestamp="2023-03-05T14:00:00Z", source_id="s1"),
        ],
    )
    sorted_graph = sort_subgraph_chronologically(subgraph)
    assert len(sorted_graph.nodes) == 2
    assert [e.source_id for e in sorted_graph.edges] == ["s1", "g1"]


def test_group_events_by_month_and_format_timeline_context() -> None:
    """Events group into chronological YYYY-MM buckets and readable context lines."""
    events = [
        {
            "source_id": "git_1",
            "source_entity": "Bob",
            "relation": "COMMITTED_CODE",
            "target_entity": "GKE",
            "timestamp": "2023-05-18T16:40:00Z",
            "evidence_text": "Provision GKE",
        },
        {
            "source_id": "slack_1",
            "source_entity": "Alice",
            "relation": "RAISED_CONCERN",
            "target_entity": "AWS Cost",
            "timestamp": "2023-02-10T09:30:00Z",
            "evidence_text": "High egress",
        },
    ]

    grouped = group_events_by_month(events)
    assert list(grouped.keys()) == ["2023-02", "2023-05"]

    context = format_timeline_context(events)
    lines = context.splitlines()
    assert len(lines) == 2
    assert lines[0].startswith("1. [2023-02-10T09:30:00Z] (slack_1) Alice -[RAISED_CONCERN]-> AWS Cost")
    assert lines[1].startswith("2. [2023-05-18T16:40:00Z] (git_1) Bob -[COMMITTED_CODE]-> GKE")
