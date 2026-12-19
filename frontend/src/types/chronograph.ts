/**
 * Frozen shared contracts for ChronoGraph (Temporal GraphRAG for Enterprise Forensics).
 * Shared across ingestion, extraction, Neo4j graph, RAG API, and Next.js frontend.
 */

export type RawSource = "slack" | "git" | "jira";

export interface RawRecord {
  id: string;
  source: RawSource;
  author: string;
  /** ISO-8601 timestamp string */
  timestamp: string;
  text: string;
  url: string;
  thread_id?: string | null;
}

export type GraphNodeLabel =
  | "Person"
  | "Technology"
  | "Decision"
  | "Ticket"
  | "Commit";

export type GraphEdgeType =
  | "ADVOCATED_FOR"
  | "ARGUED_AGAINST"
  | "COMMITTED_CODE";

export type GraphPropertyValue = string | number | boolean | null;

export interface Triple {
  subject: string;
  subject_type?: GraphNodeLabel;
  predicate: GraphEdgeType;
  object: string;
  object_type?: GraphNodeLabel;
  /** ISO-8601 timestamp when the relationship or event occurred */
  timestamp: string;
  /** Provenance ID referencing RawRecord.id */
  source_id: string;
  source?: RawSource;
  confidence?: number;
  evidence?: string | null;
}

export interface GraphNode {
  id: string;
  label: GraphNodeLabel;
  name: string;
  /** Optional ISO-8601 timestamp associated with the node */
  timestamp?: string | null;
  url?: string | null;
  properties?: Record<string, GraphPropertyValue>;
}

export interface GraphEdge {
  id?: string;
  /** Source GraphNode.id */
  source: string;
  /** Target GraphNode.id */
  target: string;
  type: GraphEdgeType;
  /** Optional ISO-8601 timestamp for temporal ordering */
  timestamp?: string | null;
  /** Provenance ID referencing RawRecord.id */
  source_record_id?: string | null;
  evidence?: string | null;
  confidence?: number;
  properties?: Record<string, GraphPropertyValue>;
}

export interface Citation {
  record_id: string;
  source: RawSource;
  author: string;
  /** ISO-8601 timestamp string */
  timestamp: string;
  excerpt: string;
  url: string;
  thread_id?: string | null;
  confidence?: number;
}

export interface TimeWindow {
  /** Inclusive ISO-8601 start bound */
  start?: string | null;
  /** Inclusive ISO-8601 end bound */
  end?: string | null;
}

export interface AskRequest {
  question: string;
  time_window?: TimeWindow | null;
  sources?: RawSource[];
  max_hops?: number;
  session_id?: string | null;
}

export interface AskResponse {
  answer: string;
  citations: Citation[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  cypher_query?: string | null;
  query_timestamp?: string;
  confidence?: number;
}
