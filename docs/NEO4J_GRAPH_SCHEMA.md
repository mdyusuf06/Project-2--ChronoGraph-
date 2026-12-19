# ChronoGraph — Neo4j Temporal Graph Schema Reference (Member 3)

**Document Type:** Day 4 — Neo4j Nodes, Edges, and Temporal Modeling Study  
**Author Role:** Member 3 — Temporal RAG Engine and Backend API  
**Status Notice:** `graph/schema.cypher` is currently a placeholder owned by Member 2 (Graph Extraction & Neo4j Database). This document captures the **Shared Schema Contract** from the ChronoGraph Project Report so Member 3 can design accurate read-only Cypher queries and mock data without modifying `graph/schema.cypher`.

---

## 1. Neo4j Basics (Beginner-Friendly Guide)

Unlike a traditional SQL database (which stores data in rigid tables and rows), **Neo4j** is a **Property Graph Database** made of three building blocks:

1. **Nodes (Entities):** The "nouns" in your forensic investigation—for example, a person (`Alice`), a technology (`GCP`), or a Jira ticket (`INFRA-104`). Each node has one or more **Labels** (like `:Person`) that act like categories.
2. **Relationships / Edges (Connections):** The "verbs" connecting two nodes—for example, `(Alice)-[:ADVOCATED_FOR]->(GCP)`. Every relationship has a **direction** (start node -> end node) and a **type** (always written in `UPPER_SNAKE_CASE`).
3. **Properties (Attributes):** Key-value pairs stored on **either nodes or relationships**—for example, `name: "Alice"`, `timestamp: "2023-03-14T10:15:00Z"`, or `source_id: "slack_msg_42"`.

In **Temporal GraphRAG**, storing **timestamps** and **source IDs** directly on nodes and edges is what lets ChronoGraph answer *"Why?"*, *"Who drove it?"*, and *"In what order did it happen?"* with exact citations.

---

## 2. Shared Node Labels & Properties

Based on the shared project contract, every node should include `id`, `timestamp`, and `source_id` (plus domain-specific fields):

| Node Label | Meaning in Forensics | Required / Expected Properties | Example Values |
| --- | --- | --- | --- |
| `:Person` | An engineer, manager, or stakeholder | `id`, `name`, `role`, `handles` (Slack/Git/Jira unified), `timestamp`, `source_id` | `name: "Alice Chen"`, `role: "Staff Engineer"` |
| `:Technology` | A cloud platform, service, or tool | `id`, `name`, `category`, `timestamp`, `source_id` | `name: "GCP"`, `category: "Cloud Provider"` |
| `:Decision` | An architectural or business decision | `id`, `title`, `summary`, `status`, `timestamp`, `source_id` | `title: "Migrate Core Services to GCP"` |
| `:Ticket` | A Jira issue or incident ticket | `id`, `ticket_key`, `title`, `status`, `priority`, `timestamp`, `source_id`, `url` | `ticket_key: "INFRA-204"`, `status: "Done"` |
| `:Commit` | A Git commit or Pull Request | `id`, `commit_hash`, `message`, `repo`, `timestamp`, `source_id`, `url` | `commit_hash: "a1b2c3d"`, `message: "Add GKE Terraform"` |
| `:Concern` | A risk, cost, latency, or security concern | `id`, `title`, `category`, `severity`, `timestamp`, `source_id` | `title: "AWS Egress Cost Spike"`, `category: "Cost"` |

---

## 3. Shared Relationship (Edge) Types & Temporal Properties

Every extracted triple `(subject)-[RELATION]->(object)` maps to a directed Neo4j relationship carrying temporal and provenance metadata:

| Relationship Type | Pattern | Meaning |
| --- | --- | --- |
| `:ADVOCATED_FOR` | `(:Person)-[:ADVOCATED_FOR]->(:Technology \| :Decision)` | A person argued in favor of a technology or decision at a specific time. |
| `:ARGUED_AGAINST` | `(:Person)-[:ARGUED_AGAINST]->(:Technology \| :Decision)` | A person raised objections or opposed a proposal at a specific time. |
| `:RAISED_CONCERN` | `(:Person)-[:RAISED_CONCERN]->(:Concern)` | A person flagged a cost, reliability, or security issue. |
| `:COMMITTED_CODE` | `(:Person)-[:COMMITTED_CODE]->(:Commit)` | A developer authored a Git commit or PR implementing work. |
| `:IMPLEMENTED` | `(:Commit \| :Ticket)-[:IMPLEMENTED]->(:Decision \| :Technology)` | Code or a ticket delivered part of a technical decision. |
| `:CREATED_TICKET` | `(:Person)-[:CREATED_TICKET]->(:Ticket)` | A person opened or tracked work in Jira. |
| `:MENTIONS` | `(:Ticket \| :Commit)-[:MENTIONS]->(:Technology \| :Concern \| :Ticket)` | Cross-references between Jira tickets, PRs, and technologies. |
| `:BLOCKED_BY` | `(:Decision \| :Ticket)-[:BLOCKED_BY]->(:Concern \| :Ticket)` | Tracks dependencies or blockers along the timeline. |

### Standard Properties on Relationships
Every temporal edge should carry:
- `timestamp` (`STRING` / ISO-8601 UTC or Neo4j `datetime`, e.g., `"2023-03-15T14:22:00Z"`): Exact time the interaction occurred.
- `valid_from` (`STRING` / `datetime`, optional): When a stance or state began (used for opinion-shift tracking).
- `valid_to` (`STRING` / `datetime`, optional): When a stance or state ended (e.g., someone opposed GCP in Feb 2023 but supported it in May 2023).
- `source_id` (`STRING`): Unique ID pointing back to the original Slack message, Git commit, or Jira ticket.
- `source_type` (`STRING`): `"slack"`, `"git"`, or `"jira"`.
- `confidence` (`FLOAT`, `0.0` to `1.0`): Extraction confidence score from Member 2's pipeline.
- `evidence_text` (`STRING`, optional): Short quote from the original artifact for citation tooltips.

---

## 4. How Time Is Modeled for Temporal RAG

Member 3's Temporal RAG Engine relies on three temporal patterns when querying Neo4j:

1. **ISO-8601 UTC Normalization:**
   All timestamps are stored in UTC (`YYYY-MM-DDTHH:MM:SSZ`) so string comparisons (`>=`, `<=`) and Neo4j `datetime()` sorting behave deterministically across time zones.
2. **Time-Window Filtering:**
   When a user asks *"What happened in Q1 2023?"*, Cypher filters edges using:
   ```cypher
   WHERE r.timestamp >= $start_time AND r.timestamp <= $end_time
   ```
3. **Chronological Ordering:**
   Retrieved paths and events are ordered from earliest to latest before sending them to GPT-4o:
   ```cypher
   ORDER BY r.timestamp ASC
   ```
4. **Opinion-Shift & Validity Intervals (`valid_from` / `valid_to`):**
   If a person has an `ARGUED_AGAINST` edge in February (`valid_from: "2023-02-10T..."`) and an `ADVOCATED_FOR` edge in May (`valid_from: "2023-05-04T..."`), chronological sorting reveals *when and why* their position changed.

---

## 5. Example Forensic Subgraph: 2023 AWS-to-GCP Migration

```text
(:Person {name: "Alice"})
   |--[:RAISED_CONCERN {timestamp: "2023-02-10T09:30:00Z", source_id: "slack_101"}]--> (:Concern {title: "High AWS Egress Cost"})
   |--[:ADVOCATED_FOR  {timestamp: "2023-03-05T14:00:00Z", source_id: "slack_145"}]--> (:Technology {name: "GCP"})

(:Person {name: "Bob"})
   |--[:ARGUED_AGAINST {timestamp: "2023-03-06T11:15:00Z", source_id: "slack_152"}]--> (:Technology {name: "GCP"})
   |--[:COMMITTED_CODE {timestamp: "2023-05-18T16:40:00Z", source_id: "git_a1b2c3"}]--> (:Commit {commit_hash: "a1b2c3", message: "Provision GKE cluster"})

(:Commit {commit_hash: "a1b2c3"})
   |--[:IMPLEMENTED    {timestamp: "2023-05-18T16:40:00Z", source_id: "git_a1b2c3"}]--> (:Decision {title: "Migrate Core Workload to GCP"})
```

Reading the timestamps from earliest (`2023-02-10`) to latest (`2023-05-18`) lets GPT-4o reconstruct a factual, source-cited story: cost concerns triggered the proposal in February, debate followed in early March, and implementation commits landed in May.

---

## 6. Constraints & Indexes Needed by Member 3 (Coordination Checklist)

When `graph/schema.cypher` is finalized by Member 2 (Jeevan), the backend RAG queries will benefit from:
- **Uniqueness constraints** on node `id` properties (for fast node lookup and idempotent `MERGE` loading).
- **Range indexes** on `timestamp`, `valid_from`, and `valid_to` properties (for fast time-window filtering).
- **Lookup indexes** on `Person.name`, `Technology.name`, `Ticket.ticket_key`, and `source_id` (for entity matching and citation resolution).
