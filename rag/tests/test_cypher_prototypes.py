"""Unit tests for Day 5 Cypher query prototypes."""

import pytest

from app.retrieval.cypher_prototypes import (
    CYPHER_PROTOTYPES,
    get_cypher_prototype,
    is_read_only_cypher,
    list_prototype_names,
)


def test_all_prototypes_are_registered_and_non_empty() -> None:
    """Verify expected prototype queries are present and populated."""
    names = list_prototype_names()
    assert len(names) >= 5
    for name in (
        "entity_timeline",
        "who_supported_technology",
        "decision_rationale",
        "person_opinion_shift",
        "implementation_trail",
    ):
        assert name in names
        proto = get_cypher_prototype(name)
        assert proto.query.strip()
        assert "MATCH " in proto.query
        assert "RETURN" in proto.query


def test_all_prototypes_are_strictly_read_only() -> None:
    """No prototype query may contain Neo4j write or schema-drop keywords."""
    for proto in CYPHER_PROTOTYPES.values():
        assert is_read_only_cypher(proto.query), (
            f"Prototype '{proto.name}' failed read-only check"
        )


def test_all_prototypes_sort_chronologically() -> None:
    """Temporal prototypes should order events ascending by timestamp."""
    for proto in CYPHER_PROTOTYPES.values():
        assert "ORDER BY" in proto.query
        assert "timestamp ASC" in proto.query


def test_all_prototypes_declare_expected_parameters() -> None:
    """Every declared parameter should appear in the query with a $ prefix."""
    for proto in CYPHER_PROTOTYPES.values():
        for param in proto.parameters:
            assert f"${param}" in proto.query, (
                f"Parameter '${param}' missing in prototype '{proto.name}'"
            )


def test_unknown_prototype_raises_value_error() -> None:
    """Requesting an unknown prototype should raise a clear ValueError."""
    with pytest.raises(ValueError, match="Unknown Cypher prototype"):
        get_cypher_prototype("non_existent_query")


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("MATCH (n:Person) RETURN n LIMIT 5", True),
        ("CREATE (n:Person {name: 'Evil'}) RETURN n", False),
        ("MATCH (n) DETACH DELETE n", False),
        ("MATCH (n) SET n.name = 'Hacked'", False),
        ("MERGE (n:Technology {name: 'GCP'})", False),
        ("", False),
    ],
)
def test_is_read_only_cypher_guard(query: str, expected: bool) -> None:
    """Verify the read-only guard allows safe queries and blocks writes."""
    assert is_read_only_cypher(query) is expected
