"""Realistic 2023 AWS-to-GCP migration mock dataset for ChronoGraph Temporal RAG.

Used automatically when Member 1 (ingestion) or Member 2 (extraction/graph)
data is not yet loaded in Neo4j, following the shared graph and citation schema.
"""

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class MockGraphEvent:
    """Represents one timestamped relationship triple with provenance metadata."""

    source_id: str
    source_type: str
    source_node_id: str
    source_entity: str
    source_label: str
    relation: str
    target_node_id: str
    target_entity: str
    target_label: str
    timestamp: str
    author: str
    url: str
    confidence: float
    evidence_text: str
    valid_from: str | None = None
    valid_to: str | None = None

    def to_record(self) -> dict[str, Any]:
        """Convert the mock event into a Neo4j-style row dictionary."""
        return {
            "source_id": self.source_id,
            "source_type": self.source_type,
            "source_node_id": self.source_node_id,
            "source_entity": self.source_entity,
            "source_labels": [self.source_label],
            "relation": self.relation,
            "target_node_id": self.target_node_id,
            "target_entity": self.target_entity,
            "target_labels": [self.target_label],
            "timestamp": self.timestamp,
            "valid_from": self.valid_from,
            "valid_to": self.valid_to,
            "author": self.author,
            "url": self.url,
            "confidence": self.confidence,
            "evidence_text": self.evidence_text,
        }


MOCK_GRAPH_EVENTS: tuple[MockGraphEvent, ...] = (
    MockGraphEvent(
        source_id="slack_101",
        source_type="slack",
        source_node_id="person_alice",
        source_entity="Alice",
        source_label="Person",
        relation="RAISED_CONCERN",
        target_node_id="concern_aws_egress",
        target_entity="High AWS Egress Cost",
        target_label="Concern",
        timestamp="2023-02-10T09:30:00Z",
        author="Alice",
        url="https://slack.example.com/archives/C01INFRA/p1676021400",
        confidence=0.95,
        evidence_text="AWS cross-AZ and NAT gateway egress bills jumped 42% this quarter.",
    ),
    MockGraphEvent(
        source_id="jira_infra_201",
        source_type="jira",
        source_node_id="person_priya",
        source_entity="Priya",
        source_label="Person",
        relation="CREATED_TICKET",
        target_node_id="ticket_infra_201",
        target_entity="INFRA-201",
        target_label="Ticket",
        timestamp="2023-02-18T11:00:00Z",
        author="Priya",
        url="https://jira.example.com/browse/INFRA-201",
        confidence=0.97,
        evidence_text="Opened INFRA-201 to benchmark AWS EKS vs GCP GKE cluster costs.",
    ),
    MockGraphEvent(
        source_id="slack_145",
        source_type="slack",
        source_node_id="person_alice",
        source_entity="Alice",
        source_label="Person",
        relation="ADVOCATED_FOR",
        target_node_id="tech_gcp",
        target_entity="GCP",
        target_label="Technology",
        timestamp="2023-03-05T14:00:00Z",
        author="Alice",
        url="https://slack.example.com/archives/C01INFRA/p1678024800",
        confidence=0.94,
        evidence_text="GKE Autopilot and Cloud Pub/Sub cut projected infra spend by 31%.",
        valid_from="2023-03-05T14:00:00Z",
    ),
    MockGraphEvent(
        source_id="slack_152",
        source_type="slack",
        source_node_id="person_bob",
        source_entity="Bob",
        source_label="Person",
        relation="ARGUED_AGAINST",
        target_node_id="tech_gcp",
        target_entity="GCP",
        target_label="Technology",
        timestamp="2023-03-06T11:15:00Z",
        author="Bob",
        url="https://slack.example.com/archives/C01INFRA/p1678101300",
        confidence=0.91,
        evidence_text="Concerned about team IAM retraining and Terraform state migration risk on GCP.",
        valid_from="2023-03-06T11:15:00Z",
        valid_to="2023-04-12T16:00:00Z",
    ),
    MockGraphEvent(
        source_id="slack_168",
        source_type="slack",
        source_node_id="person_priya",
        source_entity="Priya",
        source_label="Person",
        relation="ADVOCATED_FOR",
        target_node_id="tech_gcp",
        target_entity="GCP",
        target_label="Technology",
        timestamp="2023-03-20T15:45:00Z",
        author="Priya",
        url="https://slack.example.com/archives/C01INFRA/p1679327100",
        confidence=0.93,
        evidence_text="BigQuery and GKE VPC peering benchmarks resolved our analytics latency concern.",
        valid_from="2023-03-20T15:45:00Z",
    ),
    MockGraphEvent(
        source_id="slack_210",
        source_type="slack",
        source_node_id="person_bob",
        source_entity="Bob",
        source_label="Person",
        relation="ADVOCATED_FOR",
        target_node_id="tech_gcp",
        target_entity="GCP",
        target_label="Technology",
        timestamp="2023-04-12T16:00:00Z",
        author="Bob",
        url="https://slack.example.com/archives/C01INFRA/p1681315200",
        confidence=0.92,
        evidence_text="After Workload Identity Federation POC passed, I support moving to GCP.",
        valid_from="2023-04-12T16:00:00Z",
    ),
    MockGraphEvent(
        source_id="jira_infra_204",
        source_type="jira",
        source_node_id="person_alice",
        source_entity="Alice",
        source_label="Person",
        relation="CREATED_TICKET",
        target_node_id="ticket_infra_204",
        target_entity="INFRA-204",
        target_label="Ticket",
        timestamp="2023-04-22T10:10:00Z",
        author="Alice",
        url="https://jira.example.com/browse/INFRA-204",
        confidence=0.98,
        evidence_text="INFRA-204: Cut over core microservices from AWS EKS to GCP GKE.",
    ),
    MockGraphEvent(
        source_id="git_a1b2c3",
        source_type="git",
        source_node_id="person_bob",
        source_entity="Bob",
        source_label="Person",
        relation="COMMITTED_CODE",
        target_node_id="commit_a1b2c3",
        target_entity="git_a1b2c3",
        target_label="Commit",
        timestamp="2023-05-18T16:40:00Z",
        author="Bob",
        url="https://github.com/example/infra/commit/a1b2c3",
        confidence=0.99,
        evidence_text="Provision production GCP GKE cluster and Terraform modules for INFRA-204.",
    ),
    MockGraphEvent(
        source_id="git_a1b2c3_impl",
        source_type="git",
        source_node_id="commit_a1b2c3",
        source_entity="git_a1b2c3",
        source_label="Commit",
        relation="IMPLEMENTED",
        target_node_id="decision_gcp_migration",
        target_entity="Migrate Core Services from AWS to GCP",
        target_label="Decision",
        timestamp="2023-05-18T16:40:00Z",
        author="Bob",
        url="https://github.com/example/infra/commit/a1b2c3",
        confidence=0.96,
        evidence_text="Completed cutover from AWS EKS to GCP GKE in production.",
    ),
    MockGraphEvent(
        source_id="slack_312",
        source_type="slack",
        source_node_id="person_alice",
        source_entity="Alice",
        source_label="Person",
        relation="MENTIONS",
        target_node_id="tech_aws",
        target_entity="AWS",
        target_label="Technology",
        timestamp="2023-06-09T13:20:00Z",
        author="Alice",
        url="https://slack.example.com/archives/C01INFRA/p1686316800",
        confidence=0.90,
        evidence_text="Decommissioned legacy AWS NAT gateways; monthly cloud bill down 29%.",
    ),
)


def _matches_entity(event: MockGraphEvent, entities: list[str]) -> bool:
    """Return True if any requested entity matches the event nodes or evidence."""
    if not entities:
        return True
    haystack = " ".join(
        [
            event.source_entity,
            event.target_entity,
            event.evidence_text,
            event.author,
        ]
    ).lower()
    return any(entity.lower() in haystack for entity in entities)


def _matches_intent(event: MockGraphEvent, intent: str) -> bool:
    """Apply lightweight intent filtering so who/what queries stay focused."""
    if intent == "who":
        return event.relation in {
            "ADVOCATED_FOR",
            "ARGUED_AGAINST",
            "COMMITTED_CODE",
            "CREATED_TICKET",
            "RAISED_CONCERN",
        }
    if intent == "what":
        return event.relation in {
            "COMMITTED_CODE",
            "CREATED_TICKET",
            "IMPLEMENTED",
            "MENTIONS",
        }
    return True


def query_mock_events(
    entities: list[str] | None = None,
    start_time: str | None = None,
    end_time: str | None = None,
    intent: str = "general",
    limit: int = 25,
) -> list[dict[str, Any]]:
    """Filter MOCK_GRAPH_EVENTS by entity, UTC time bounds, and intent."""
    normalized_entities = [e for e in (entities or []) if e]
    matched: list[dict[str, Any]] = []

    for event in MOCK_GRAPH_EVENTS:
        if start_time and event.timestamp < start_time:
            continue
        if end_time and event.timestamp > end_time:
            continue
        if not _matches_entity(event, normalized_entities):
            continue
        if not _matches_intent(event, intent):
            continue
        matched.append(event.to_record())

    # If strict intent filtering returned nothing, relax intent filter only
    if not matched and intent in {"who", "what"}:
        for event in MOCK_GRAPH_EVENTS:
            if start_time and event.timestamp < start_time:
                continue
            if end_time and event.timestamp > end_time:
                continue
            if _matches_entity(event, normalized_entities):
                matched.append(event.to_record())

    matched.sort(key=lambda row: row["timestamp"])
    return matched[:limit]
