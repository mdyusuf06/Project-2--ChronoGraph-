"""Unit tests for Day 9 query entity and time-range extraction."""

from app.rag.entity_extractor import (
    extract_entities,
    extract_entities_and_time,
    extract_time_range,
)
from app.schemas import TimeRange


def test_week2_example_question_extracts_gcp_and_2023() -> None:
    """Matches the Week 2 example: GCP entity + full 2023 date range."""
    entities, time_range = extract_entities_and_time(
        "Who supported the GCP migration in 2023?"
    )
    assert entities == ["GCP"]
    assert time_range == TimeRange(start="2023-01-01", end="2023-12-31")


def test_extracts_multiple_technologies_in_order() -> None:
    """AWS and GCP are both extracted in order of appearance."""
    entities, time_range = extract_entities_and_time(
        "Why did we migrate from AWS to GCP in 2023?"
    )
    assert entities == ["AWS", "GCP"]
    assert time_range == TimeRange(start="2023-01-01", end="2023-12-31")


def test_normalizes_cloud_provider_aliases() -> None:
    """Full cloud names normalize to canonical graph technology names."""
    entities = extract_entities(
        "Compare Amazon Web Services and Google Cloud Platform usage"
    )
    assert entities == ["AWS", "GCP"]


def test_extracts_person_and_jira_ticket_with_month_range() -> None:
    """Extracts person name, Jira ticket key, and exact month start/end."""
    entities, time_range = extract_entities_and_time(
        "What did Alice change for INFRA-204 in March 2023?"
    )
    assert entities == ["Alice", "INFRA-204"]
    assert time_range == TimeRange(start="2023-03-01", end="2023-03-31")


def test_handles_leap_year_february_and_quarters() -> None:
    """Quarter and leap-year month ranges compute exact end dates."""
    assert extract_time_range("Show incidents in Q1 2023") == TimeRange(
        start="2023-01-01", end="2023-03-31"
    )
    assert extract_time_range("Show changes in February 2024") == TimeRange(
        start="2024-02-01", end="2024-02-29"
    )


def test_handles_explicit_iso_dates_and_relative_bounds() -> None:
    """Explicit ISO ranges and before/after bounds map accurately."""
    assert extract_time_range(
        "What happened between 2023-02-01 and 2023-05-18?"
    ) == TimeRange(start="2023-02-01", end="2023-05-18")
    assert extract_time_range("Events before 2023-06-01") == TimeRange(
        start=None, end="2023-06-01"
    )
    assert extract_time_range("Events after 2023-03-01") == TimeRange(
        start="2023-03-01", end=None
    )


def test_question_without_dates_returns_empty_time_range() -> None:
    """Questions without temporal expressions return None bounds."""
    assert extract_time_range("Who owns the Terraform repo?") == TimeRange(
        start=None, end=None
    )
