import type {
  AskRequest,
  AskResponse,
  Citation,
  GraphEdge,
  GraphNode,
} from "@/src/types/chronograph";

export const PLANTED_FORENSICS_QUESTION =
  "Why did we switch from AWS to GCP in 2023, and what were the main engineering concerns?";

export const MOCK_ASK_REQUEST: AskRequest = {
  question: PLANTED_FORENSICS_QUESTION,
  time_window: {
    start: "2023-01-01T00:00:00Z",
    end: "2023-12-31T23:59:59Z",
  },
  sources: ["slack", "git", "jira"],
  max_hops: 3,
  session_id: "forensics-aws-gcp-2023",
};

export const MOCK_CITATIONS: Citation[] = [
  {
    record_id: "rec-jira-fin214",
    source: "jira",
    author: "Priya Nair",
    timestamp: "2023-01-18T16:20:00Z",
    excerpt:
      "FIN-214: Q1 AWS bill jumped +42% QoQ ($184k -> $261k), driven by cross-AZ Kafka replication and NAT Gateway egress charges on EKS analytics clusters.",
    url: "https://jira.internal.chronograph.dev/browse/FIN-214",
    thread_id: null,
    confidence: 0.96,
  },
  {
    record_id: "rec-slack-001",
    source: "slack",
    author: "Priya Nair",
    timestamp: "2023-02-09T18:05:00Z",
    excerpt:
      "#arch-cloud-strategy: Modeling GKE Autopilot + BigQuery with 3-year Committed Use Discounts projects a 34% TCO reduction and eliminates our $68k/mo AWS NAT Gateway tax.",
    url: "https://slack.internal.chronograph.dev/archives/C04ARCH01/p1675965900120400",
    thread_id: "1675965900.120400",
    confidence: 0.95,
  },
  {
    record_id: "rec-slack-002",
    source: "slack",
    author: "Marcus Vance",
    timestamp: "2023-03-14T15:42:00Z",
    excerpt:
      "#arch-cloud-strategy: Strong pushback on Q2 cutover — GCP IAM Workload Identity mapping and VPC Service Controls perimeter parity aren't audited yet. Moving before CMEK key-rotation parity creates an unacceptable blast radius.",
    url: "https://slack.internal.chronograph.dev/archives/C04ARCH01/p1678808520441900",
    thread_id: "1678808520.441900",
    confidence: 0.94,
  },
  {
    record_id: "rec-slack-003",
    source: "slack",
    author: "Devon Brooks",
    timestamp: "2023-03-22T11:15:00Z",
    excerpt:
      "#data-platform: Benchmarking Spark jobs from AWS EMR to Dataproc shows p95 shuffle latency spikes (+28%) on skewed Parquet partitions, plus Terraform state-lock drift if we manage dual clouds in one root workspace.",
    url: "https://slack.internal.chronograph.dev/archives/C07DATA02/p1679483700881200",
    thread_id: "1679483700.881200",
    confidence: 0.92,
  },
  {
    record_id: "rec-jira-sec389",
    source: "jira",
    author: "Marcus Vance",
    timestamp: "2023-04-11T10:30:00Z",
    excerpt:
      "SEC-389: Hard release gate — no production workload migration until VPC-SC ingress/egress perimeters, Cloud KMS CMEK auto-rotation (30d), and SOC2 audit log sinks pass pen-test verification.",
    url: "https://jira.internal.chronograph.dev/browse/SEC-389",
    thread_id: null,
    confidence: 0.97,
  },
  {
    record_id: "rec-git-adr042",
    source: "git",
    author: "Elena Rostova",
    timestamp: "2023-06-15T17:00:00Z",
    excerpt:
      "PR #418 (docs/adr/042-aws-to-gcp-migration.md): Approved phased migration of EKS & EMR workloads to GKE + BigQuery; mandates SEC-389 sign-off and a 6-week dual-write shadow period prior to AWS teardown.",
    url: "https://github.internal.chronograph.dev/platform/infra-adr/pull/418",
    thread_id: "pr-418",
    confidence: 0.98,
  },
  {
    record_id: "rec-git-9f4c21a",
    source: "git",
    author: "Marcus Vance",
    timestamp: "2023-07-19T20:14:00Z",
    excerpt:
      "commit 9f4c21a: feat(infra): bootstrap GKE Autopilot, VPC-SC perimeter, and Cloud KMS 30-day CMEK module in isolated Terraform state workspaces — closes SEC-389 security blockers.",
    url: "https://github.internal.chronograph.dev/platform/terraform-gcp-core/commit/9f4c21a",
    thread_id: "pr-512",
    confidence: 0.96,
  },
  {
    record_id: "rec-slack-005",
    source: "slack",
    author: "Devon Brooks",
    timestamp: "2023-10-12T16:45:00Z",
    excerpt:
      "#cloud-cutover: Dual-write CDC validation (c71e80b) hit 99.98% row parity across 4 weeks in Sep–Oct; Marcus signed off on final cutover and AWS NAT/EKS teardown saved $71k in the first billing cycle.",
    url: "https://slack.internal.chronograph.dev/archives/C09CUTOVER/p1697129100309100",
    thread_id: "1697129100.309100",
    confidence: 0.95,
  },
];

export const MOCK_GRAPH_NODES: GraphNode[] = [
  {
    id: "node-person-priya",
    label: "Person",
    name: "Priya Nair",
    timestamp: "2023-01-18T16:20:00Z",
    properties: { role: "Principal Infrastructure Architect", team: "Platform" },
  },
  {
    id: "node-person-marcus",
    label: "Person",
    name: "Marcus Vance",
    timestamp: "2023-03-14T15:42:00Z",
    properties: { role: "Staff SRE / Security Lead", team: "Security" },
  },
  {
    id: "node-person-devon",
    label: "Person",
    name: "Devon Brooks",
    timestamp: "2023-03-22T11:15:00Z",
    properties: { role: "Senior Data Platform Engineer", team: "Data" },
  },
  {
    id: "node-person-elena",
    label: "Person",
    name: "Elena Rostova",
    timestamp: "2023-06-15T17:00:00Z",
    properties: { role: "VP of Platform Engineering", team: "Executive" },
  },
  {
    id: "node-tech-aws",
    label: "Technology",
    name: "AWS (EKS / EMR / S3)",
    timestamp: "2023-01-18T16:20:00Z",
    properties: { category: "Cloud Provider", status: "Deprecated Q4 2023" },
  },
  {
    id: "node-tech-gcp",
    label: "Technology",
    name: "GCP (GKE / BigQuery / Cloud KMS)",
    timestamp: "2023-02-09T18:05:00Z",
    properties: { category: "Cloud Provider", status: "Primary" },
  },
  {
    id: "node-tech-terraform",
    label: "Technology",
    name: "Terraform Multi-Cloud IaC",
    timestamp: "2023-05-04T14:50:00Z",
    properties: { category: "Infrastructure as Code", isolation: "Workspace-split" },
  },
  {
    id: "node-decision-adr042",
    label: "Decision",
    name: "ADR-042: AWS-to-GCP Migration",
    timestamp: "2023-06-15T17:00:00Z",
    url: "https://github.internal.chronograph.dev/platform/infra-adr/pull/418",
    properties: { state: "Accepted", target_quarter: "Q4 2023" },
  },
  {
    id: "node-ticket-fin214",
    label: "Ticket",
    name: "FIN-214: AWS Egress Spend Spike",
    timestamp: "2023-01-18T16:20:00Z",
    url: "https://jira.internal.chronograph.dev/browse/FIN-214",
    properties: { severity: "High", cost_delta_pct: 42 },
  },
  {
    id: "node-ticket-sec389",
    label: "Ticket",
    name: "SEC-389: GCP VPC-SC & KMS Audit",
    timestamp: "2023-04-11T10:30:00Z",
    url: "https://jira.internal.chronograph.dev/browse/SEC-389",
    properties: { severity: "Blocker", status: "Resolved" },
  },
  {
    id: "node-commit-9f4c21a",
    label: "Commit",
    name: "9f4c21a: GKE + Cloud KMS Module",
    timestamp: "2023-07-19T20:14:00Z",
    url: "https://github.internal.chronograph.dev/platform/terraform-gcp-core/commit/9f4c21a",
    properties: { repo: "terraform-gcp-core", sha: "9f4c21a" },
  },
  {
    id: "node-commit-c71e80b",
    label: "Commit",
    name: "c71e80b: Dual-Write CDC Pipeline",
    timestamp: "2023-08-28T21:05:00Z",
    url: "https://github.internal.chronograph.dev/platform/data-cdc/commit/c71e80b",
    properties: { repo: "data-cdc", sha: "c71e80b" },
  },
];

export const MOCK_GRAPH_EDGES: GraphEdge[] = [
  {
    id: "edge-01",
    source: "node-person-priya",
    target: "node-ticket-fin214",
    type: "ADVOCATED_FOR",
    timestamp: "2023-01-18T16:20:00Z",
    source_record_id: "rec-jira-fin214",
    evidence: "Escalated +42% QoQ AWS egress and NAT Gateway cost anomaly.",
    confidence: 0.96,
    properties: { confidence: 0.96 },
  },
  {
    id: "edge-02",
    source: "node-person-priya",
    target: "node-tech-aws",
    type: "ARGUED_AGAINST",
    timestamp: "2023-02-09T18:05:00Z",
    source_record_id: "rec-slack-001",
    evidence: "Flagged $68k/mo AWS NAT Gateway fees and EKS upgrade toil.",
    confidence: 0.95,
    properties: { confidence: 0.95 },
  },
  {
    id: "edge-03",
    source: "node-person-priya",
    target: "node-tech-gcp",
    type: "ADVOCATED_FOR",
    timestamp: "2023-02-09T18:05:00Z",
    source_record_id: "rec-slack-001",
    evidence: "Proposed GKE Autopilot + BigQuery CUDs for 34% lower TCO.",
    confidence: 0.95,
    properties: { confidence: 0.95 },
  },
  {
    id: "edge-04",
    source: "node-person-marcus",
    target: "node-tech-gcp",
    type: "ARGUED_AGAINST",
    timestamp: "2023-03-14T15:42:00Z",
    source_record_id: "rec-slack-002",
    evidence: "Objected to premature cutover before VPC-SC and CMEK parity.",
    confidence: 0.94,
    properties: { confidence: 0.94 },
  },
  {
    id: "edge-05",
    source: "node-person-devon",
    target: "node-tech-gcp",
    type: "ARGUED_AGAINST",
    timestamp: "2023-03-22T11:15:00Z",
    source_record_id: "rec-slack-003",
    evidence: "Raised +28% Dataproc shuffle latency and Parquet skew concerns.",
    confidence: 0.91,
    properties: { confidence: 0.91 },
  },
  {
    id: "edge-06",
    source: "node-person-marcus",
    target: "node-ticket-sec389",
    type: "ADVOCATED_FOR",
    timestamp: "2023-04-11T10:30:00Z",
    source_record_id: "rec-jira-sec389",
    evidence: "Mandated SEC-389 pen-test and 30-day CMEK rotation gate.",
    confidence: 0.97,
    properties: { confidence: 0.97 },
  },
  {
    id: "edge-07",
    source: "node-person-devon",
    target: "node-tech-terraform",
    type: "ADVOCATED_FOR",
    timestamp: "2023-05-04T14:50:00Z",
    source_record_id: "rec-slack-003",
    evidence: "Required isolated Terraform state workspaces to stop drift.",
    confidence: 0.92,
    properties: { confidence: 0.92 },
  },
  {
    id: "edge-08",
    source: "node-person-elena",
    target: "node-decision-adr042",
    type: "ADVOCATED_FOR",
    timestamp: "2023-06-15T17:00:00Z",
    source_record_id: "rec-git-adr042",
    evidence: "Approved ADR-042 authorizing phased AWS-to-GCP migration.",
    confidence: 0.98,
    properties: { confidence: 0.98 },
  },
  {
    id: "edge-09",
    source: "node-person-elena",
    target: "node-tech-gcp",
    type: "ADVOCATED_FOR",
    timestamp: "2023-06-15T17:00:00Z",
    source_record_id: "rec-git-adr042",
    evidence: "Selected GCP as target platform under ADR-042 guardrails.",
    confidence: 0.96,
    properties: { confidence: 0.96 },
  },
  {
    id: "edge-10",
    source: "node-person-elena",
    target: "node-tech-aws",
    type: "ARGUED_AGAINST",
    timestamp: "2023-06-15T17:00:00Z",
    source_record_id: "rec-git-adr042",
    evidence: "Formalized scheduled teardown of AWS EKS/EMR clusters.",
    confidence: 0.95,
    properties: { confidence: 0.95 },
  },
  {
    id: "edge-11",
    source: "node-person-marcus",
    target: "node-commit-9f4c21a",
    type: "COMMITTED_CODE",
    timestamp: "2023-07-19T20:14:00Z",
    source_record_id: "rec-git-9f4c21a",
    evidence: "Merged GKE Autopilot, VPC-SC, and Cloud KMS CMEK module.",
    confidence: 0.97,
    properties: { confidence: 0.97 },
  },
  {
    id: "edge-12",
    source: "node-person-devon",
    target: "node-commit-9f4c21a",
    type: "ADVOCATED_FOR",
    timestamp: "2023-07-19T19:40:00Z",
    source_record_id: "rec-git-9f4c21a",
    evidence: "Validated Terraform workspace isolation in PR #512 review.",
    confidence: 0.9,
    properties: { confidence: 0.9 },
  },
  {
    id: "edge-13",
    source: "node-person-devon",
    target: "node-commit-c71e80b",
    type: "COMMITTED_CODE",
    timestamp: "2023-08-28T21:05:00Z",
    source_record_id: "rec-slack-005",
    evidence: "Implemented S3-to-GCS dual-write CDC pipeline and flags.",
    confidence: 0.96,
    properties: { confidence: 0.96 },
  },
  {
    id: "edge-14",
    source: "node-person-marcus",
    target: "node-decision-adr042",
    type: "ADVOCATED_FOR",
    timestamp: "2023-10-12T16:45:00Z",
    source_record_id: "rec-slack-005",
    evidence: "Signed off on final October cutover after 99.98% parity.",
    confidence: 0.94,
    properties: { confidence: 0.94 },
  },
];

export const MOCK_CYPHER_QUERY = `MATCH (p:Person)-[r:ADVOCATED_FOR|ARGUED_AGAINST|COMMITTED_CODE]->(target)
WHERE r.timestamp >= datetime("2023-01-01T00:00:00Z")
  AND r.timestamp <= datetime("2023-12-31T23:59:59Z")
  AND (target:Technology OR target:Decision OR target:Ticket OR target:Commit)
RETURN p, r, target
ORDER BY r.timestamp ASC
LIMIT 50`;

export const MOCK_NARRATIVE_ANSWER = `The 2023 switch from AWS to GCP was driven primarily by unsustainable cross-AZ and NAT Gateway egress costs, paired with Kubernetes operational overhead, and progressed through a gated 10-month engineering sequence:

- **January 2023 — Cost Anomaly Escalation:** Principal Infrastructure Architect Priya Nair opened **FIN-214** after quarterly AWS spend jumped 42% QoQ ($184k to $261k), isolating cross-AZ Kafka replication and NAT Gateway egress fees as the primary drivers [1].
- **February 2023 — GCP TCO Proposal:** Priya modeled a migration from AWS EKS and EMR to GCP GKE Autopilot and BigQuery under 3-year Committed Use Discounts, projecting a 34% TCO reduction and eliminating roughly $68k/month in NAT Gateway fees [2].
- **March 2023 — Security & Data Engineering Concerns:** Staff SRE Marcus Vance pushed back on an aggressive Q2 cutover, warning that GCP IAM Workload Identity mapping, VPC Service Controls (VPC-SC), and Cloud KMS CMEK rotation parity were unverified [3]. Concurrently, Senior Data Platform Engineer Devon Brooks flagged a +28% p95 Spark shuffle latency regression on Dataproc with skewed Parquet partitions and warned of Terraform state-lock drift across dual-cloud workspaces [4].
- **April 2023 — Hard Security Gates:** Marcus formalized **SEC-389** as a mandatory release blocker requiring pen-tested VPC-SC ingress/egress perimeters, 30-day Cloud KMS CMEK auto-rotation, and SOC2 audit log sinks before any production workloads could move [5].
- **May 2023 — Terraform Workspace Isolation:** Platform and Data engineering decoupled AWS and GCP state backends into isolated Terraform workspaces to eliminate cross-cloud state-lock drift prior to provisioning [4].
- **June 2023 — Formal Approval (ADR-042):** VP of Platform Engineering Elena Rostova merged **ADR-042** (PR #418), authorizing a phased transition from AWS to GCP contingent on closing SEC-389 and completing a 6-week dual-write shadow validation period [6].
- **July 2023 — Guardrailed Core Infrastructure:** Marcus merged commit \`9f4c21a\` delivering GKE Autopilot, VPC-SC perimeters, and Cloud KMS CMEK modules in isolated Terraform workspaces, resolving the SEC-389 security blockers [7].
- **August 2023 — Dual-Write CDC Implementation:** Devon shipped the S3-to-GCS dual-write CDC pipeline and canary cutover feature flags (\`c71e80b\`) to validate data completeness without risking production analytics [8].
- **September 2023 — Shadow Validation & Tuning:** Throughout September, the dual-write pipeline ran in shadow mode alongside AWS EMR/EKS, verifying Parquet partition skew mitigations and achieving 99.98% row parity without KMS or VPC-SC regressions [8].
- **October 2023 — Final Cutover & AWS Teardown:** Following 4 weeks of clean parity telemetry, Marcus signed off on the October production cutover; tearing down AWS NAT Gateways and EKS clusters saved $71k in the first billing cycle [8].`;

export const MOCK_ASK_RESPONSE: AskResponse = {
  answer: MOCK_NARRATIVE_ANSWER,
  citations: MOCK_CITATIONS,
  nodes: MOCK_GRAPH_NODES,
  edges: MOCK_GRAPH_EDGES,
  cypher_query: MOCK_CYPHER_QUERY,
  query_timestamp: "2026-12-19T17:47:48Z",
  confidence: 0.95,
};
