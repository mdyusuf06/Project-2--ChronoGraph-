"""Schema-aware LangChain prompt templates for Text-to-Cypher generation.

Guides GPT-4o to translate forensic questions and QueryUnderstanding metadata
into strictly read-only, chronologically ordered Neo4j Cypher queries aligned
with docs/NEO4J_GRAPH_SCHEMA.md.
"""

from langchain_core.prompts import ChatPromptTemplate

from app.schemas import QueryUnderstanding

CHRONOGRAPH_SCHEMA_TEXT = """
Node Labels and Properties:
- Person: id, name, role, handles, timestamp, source_id
- Technology: id, name, category, timestamp, source_id
- Decision: id, title, summary, status, timestamp, source_id
- Ticket: id, ticket_key, title, status, priority, timestamp, source_id, url
- Commit: id, commit_hash, message, repo, timestamp, source_id, url
- Concern: id, title, category, severity, timestamp, source_id

Relationship Types (directed):
- (:Person)-[:ADVOCATED_FOR]->(:Technology|:Decision)
- (:Person)-[:ARGUED_AGAINST]->(:Technology|:Decision)
- (:Person)-[:RAISED_CONCERN]->(:Concern)
- (:Person)-[:COMMITTED_CODE]->(:Commit)
- (:Commit|:Ticket)-[:IMPLEMENTED]->(:Decision|:Technology)
- (:Person)-[:CREATED_TICKET]->(:Ticket)
- (:Ticket|:Commit)-[:MENTIONS]->(:Technology|:Concern|:Ticket)
- (:Decision|:Ticket)-[:BLOCKED_BY]->(:Concern|:Ticket)

Standard Temporal & Citation Properties on Relationships:
- timestamp (ISO-8601 UTC string, e.g., "2023-03-15T14:22:00Z")
- valid_from, valid_to (optional ISO-8601 UTC strings for stance intervals)
- source_id (unique ID of Slack message, Git commit, or Jira ticket)
- source_type ("slack", "git", or "jira")
- confidence (float 0.0 to 1.0)
- evidence_text (short source quote)
""".strip()

CYPHER_FEW_SHOT_EXAMPLES = """
Example 1 (intent=who):
Question: Who supported the GCP migration in 2023?
Cypher:
MATCH (p:Person)-[r:ADVOCATED_FOR]->(t:Technology)
WHERE toLower(t.name) CONTAINS 'gcp'
  AND r.timestamp >= '2023-01-01T00:00:00Z'
  AND r.timestamp <= '2023-12-31T23:59:59Z'
RETURN p.name AS person_name, type(r) AS relation, t.name AS target, r.timestamp AS timestamp, r.source_id AS source_id, r.evidence_text AS evidence_text
ORDER BY r.timestamp ASC
LIMIT 25

Example 2 (intent=why):
Question: Why did we migrate from AWS to GCP in 2023?
Cypher:
MATCH (p:Person)-[r:ADVOCATED_FOR|ARGUED_AGAINST|RAISED_CONCERN]->(target)
WHERE (target:Technology OR target:Decision OR target:Concern)
  AND (toLower(coalesce(target.name, target.title, '')) CONTAINS 'aws'
       OR toLower(coalesce(target.name, target.title, '')) CONTAINS 'gcp')
  AND r.timestamp >= '2023-01-01T00:00:00Z'
  AND r.timestamp <= '2023-12-31T23:59:59Z'
RETURN p.name AS person_name, type(r) AS relation, coalesce(target.name, target.title) AS target, r.timestamp AS timestamp, r.source_id AS source_id, r.evidence_text AS evidence_text
ORDER BY r.timestamp ASC
LIMIT 25
""".strip()

CYPHER_GENERATION_SYSTEM_PROMPT = """
You are a Neo4j Cypher expert for ChronoGraph, an enterprise forensic GraphRAG system.
Translate the user's question and extracted query understanding into ONE valid,
strictly read-only Neo4j Cypher query.

Mandatory Rules:
1. READ-ONLY ONLY: Never use CREATE, MERGE, DELETE, DETACH, SET, REMOVE, DROP, or dbms calls.
2. TEMPORAL ORDERING: Always return r.timestamp (or node timestamp) and include ORDER BY ... ASC.
3. TIME FILTERING: When start_time or end_time is provided (not "none"), filter timestamps inclusively.
4. CITATIONS: Always return source_id (and evidence_text when available) so claims can be cited.
5. BOUNDED RESULTS: Always include a reasonable LIMIT (default 25).
6. OUTPUT FORMAT: Output ONLY the raw Cypher query with no markdown fences or commentary.

Graph Schema:
{schema}

Reference Examples:
{examples}
""".strip()

CYPHER_RETRY_SYSTEM_PROMPT = """
You are fixing a Neo4j Cypher query for ChronoGraph.
Rewrite the query so it is syntactically valid, strictly read-only (no CREATE, MERGE,
DELETE, SET, REMOVE, DROP), uses only labels/relationships from the schema, sorts
chronologically (ORDER BY ... ASC), and outputs ONLY raw Cypher without markdown.

Graph Schema:
{schema}
""".strip()


def get_text_to_cypher_prompt() -> ChatPromptTemplate:
    """Build the LangChain ChatPromptTemplate for Text-to-Cypher generation."""
    return ChatPromptTemplate.from_messages(
        [
            ("system", CYPHER_GENERATION_SYSTEM_PROMPT),
            (
                "human",
                "Question: {question}\n"
                "Detected Intent: {intent}\n"
                "Detected Entities: {entities}\n"
                "Time Range Start: {start_time}\n"
                "Time Range End: {end_time}\n"
                "Generate the read-only chronological Cypher query:",
            ),
        ]
    )


def get_cypher_retry_prompt() -> ChatPromptTemplate:
    """Build the LangChain ChatPromptTemplate for repairing invalid Cypher."""
    return ChatPromptTemplate.from_messages(
        [
            ("system", CYPHER_RETRY_SYSTEM_PROMPT),
            (
                "human",
                "Original Question: {question}\n"
                "Failed Cypher:\n{failed_cypher}\n\n"
                "Error Message:\n{error_message}\n\n"
                "Return the corrected read-only Cypher query:",
            ),
        ]
    )


def format_cypher_prompt_inputs(
    question: str,
    understanding: QueryUnderstanding,
    schema_text: str | None = None,
) -> dict[str, str]:
    """Format question and QueryUnderstanding into prompt template variables."""
    entities = ", ".join(understanding.entities) if understanding.entities else "none"
    start_time = (
        f"{understanding.time_range.start}T00:00:00Z"
        if understanding.time_range.start
        else "none"
    )
    end_time = (
        f"{understanding.time_range.end}T23:59:59Z"
        if understanding.time_range.end
        else "none"
    )
    return {
        "schema": schema_text or CHRONOGRAPH_SCHEMA_TEXT,
        "examples": CYPHER_FEW_SHOT_EXAMPLES,
        "question": question,
        "intent": understanding.intent,
        "entities": entities,
        "start_time": start_time,
        "end_time": end_time,
    }
