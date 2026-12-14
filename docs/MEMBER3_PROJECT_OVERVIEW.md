# ChronoGraph — Member 3 Project Overview: Temporal RAG Engine & Backend API

**Document Type:** Day 1 Project Analysis & Architecture Overview  
**Author Role:** Member 3 — Temporal RAG Engine and Backend API  
**Status Legend:**  
- **Existing (Implemented):** Code or configuration currently present in the repository.  
- **Placeholder:** Empty or stub file reserved for future work.  
- **Planned (Not Yet Implemented):** Future capabilities designed for upcoming sprints.

---

## 1. Project Introduction

**ChronoGraph** is a **Temporal GraphRAG (Graph Retrieval-Augmented Generation)** platform designed for **enterprise forensic investigations**.

In a typical enterprise investigation (such as security incident analysis, compliance auditing, or fraud investigation), investigators must piece together scattered, time-stamped records—such as emails, access logs, chat messages, financial transactions, and incident reports. Traditional search tools struggle because they look at documents in isolation and ignore **when** events happened and **how** people, systems, and actions connect over time.

ChronoGraph solves this by combining:
1. **Data Ingestion (`ingestion/`):** Collecting raw, time-stamped enterprise artifacts.
2. **Temporal Extraction (`extraction/`):** Identifying entities (people, systems, documents), events, and time-bounded relationships.
3. **Temporal Knowledge Graph (`graph/`):** Storing those entities and time-stamped relationships in a **Neo4j** graph database.
4. **Temporal RAG Engine & Backend API (`rag/`):** Allowing investigators to ask natural-language questions (including time-sensitive questions) and receive accurate, evidence-backed answers grounded in the Neo4j graph.
5. **Frontend Web Interface (`frontend/`):** Providing an interactive user interface for forensic analysts to run queries and explore timelines.

---

## 2. Existing Backend Implementation Analysis

An inspection of the current repository confirms that the project is in its **initial scaffolding phase**. No business logic, database connections, or LLM pipelines have been implemented yet.

### Summary of Inspected Files

| File Path | Current Status | What Actually Exists |
| --- | --- | --- |
| `rag/main.py` | **Existing (Minimal Stub)** | Defines a FastAPI application (`title="ChronoGraph RAG API"`, `version="0.1.0"`), a `# TODO` comment to integrate LangChain + Neo4j Temporal GraphRAG, and a single `GET /health` endpoint returning `{"status": "ok"}`. |
| `rag/requirements.txt` | **Existing (Minimal)** | Lists `fastapi` and `uvicorn` as active dependencies. `langchain` and `langchain-neo4j` are present only as commented-out placeholders (`# langchain`, `# langchain-neo4j`). |
| `rag/README.md` | **Placeholder** | Contains a 3-line summary stating it is a placeholder for the LangChain + FastAPI Temporal GraphRAG service. |
| `graph/schema.cypher` | **Placeholder** | Contains only two comment lines (`// ChronoGraph Neo4j Schema Placeholder` and a `// TODO` for constraints, indexes, and temporal relationship patterns). |
| `graph/README.md` | **Placeholder** | Contains a 3-line description for future Neo4j schema, constraints, indexes, and Cypher queries. |
| `docker-compose.yml` | **Existing (Infrastructure)** | Configures a local `neo4j:5-community` container (`chronograph-neo4j`) exposing port `7474` (HTTP Browser) and port `7687` (Bolt protocol), with persistent `neo4j_data` and `neo4j_logs` volumes. |
| `.env.example` | **Existing (Template)** | Defines environment variable placeholders for `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`, and `OPENAI_API_KEY`. |
| `ingestion/dags/placeholder_dag.py` | **Placeholder** | Contains only a docstring and a `# TODO` comment for Apache Airflow DAGs. |
| `extraction/pipeline.py` | **Placeholder** | Contains only a docstring and a `# TODO` comment for the LlamaIndex + Ollama extraction pipeline. |
| `frontend/README.md` | **Placeholder** | Contains a 3-line placeholder for the Next.js + Tailwind CSS application. |
| `README.md` | **Existing (Overview)** | Documents the repository layout, local setup steps (Docker Neo4j + FastAPI `/health`), and an initial module ownership table (`TBD`). |

### Key Takeaways from the Current Backend (`rag/`)
- **What works today:** Running `uvicorn main:app --reload` inside `rag/` starts a FastAPI web server that responds to `GET http://localhost:8000/health` with HTTP 200 and `{"status": "ok"}`.
- **What does not exist yet:** There is no Neo4j database driver or connection lifecycle, no environment variable loading (`.env`), no LangChain integration, no OpenAI/GPT-4o client, no Cypher query execution, no temporal retrieval logic, and no `/query` or timeline API endpoints.

---

## 3. Current System Architecture

### Current State (Day 1 Baseline)

At this stage, only the **Neo4j container definition** (`docker-compose.yml`) and the **FastAPI `/health` stub** (`rag/main.py`) are runnable. All pipeline connections between modules are **planned** and not yet wired together.

```text
[Existing Infrastructure & Stubs Only]

  +-----------------------+          +---------------------------+
  |   docker-compose.yml  |          |         rag/main.py       |
  |  Neo4j 5 Community    |          |   FastAPI App (v0.1.0)    |
  |  Ports: 7474, 7687    |          |   GET /health -> {"ok"}   |
  +-----------------------+          +---------------------------+
             ^                                     ^
             | (No connection implemented yet)     | (No LangChain/LLM yet)
             |                                     |
  +-----------------------+          +---------------------------+
  | graph/schema.cypher   |          |   ingestion/ & extraction/|
  | (Comments/TODO only)  |          |   (Placeholder stubs)     |
  +-----------------------+          +---------------------------+
```

### Target End-to-End Architecture (Planned)

Once all team modules are built, data and queries will flow across the system in two main phases:

1. **Offline / Background Knowledge Construction (Upstream Modules):**
   - `ingestion/` (Airflow DAGs) collects raw enterprise artifacts and timestamps.
   - `extraction/` (LlamaIndex + Ollama) extracts entities, events, and time-stamped relationships.
   - `graph/` (Neo4j schema & Cypher) stores the structured temporal knowledge graph in Neo4j.
2. **Online Forensic Q&A (Member 3 Backend & Member 4 Frontend):**
   - A user submits a forensic question from `frontend/` (Next.js) to the FastAPI backend in `rag/`.
   - The Temporal RAG engine translates the user's question (including any date/time filters) into Cypher queries and/or graph+vector lookups against Neo4j.
   - Retrieved temporal facts are passed as grounded context to **GPT-4o** via **LangChain**, producing an answer with timestamps and source citations.

---

## 4. My Member 3 Responsibilities

> **Note on Repository Alignment:** The root `README.md` currently contains a preliminary `TBD` module table listing `graph/` under Member 3 and `rag/`, `frontend/` under Member 4. Per current team assignment, my scope as **Member 3** is the **Temporal RAG Engine and Backend API** (`rag/`), collaborating closely with the Neo4j graph modeling (`graph/`) and frontend (`frontend/`) owners.

As **Member 3**, I am responsible for building the intelligence and API layer that turns the stored Neo4j temporal graph into a usable forensic investigation service:

1. **Backend API Architecture (`rag/`):**
   - Expand `rag/main.py` into a well-structured FastAPI application (routers, request/response schemas using Pydantic, configuration management via environment variables, error handling, and CORS support for the frontend).
2. **Neo4j Database Connectivity:**
   - Connect the FastAPI service to the Neo4j instance using the credentials configured in `.env` (`NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`), using `langchain-neo4j` and/or the official `neo4j` Python driver.
3. **Temporal RAG Engine (LangChain + GPT-4o):**
   - Design and implement the retrieval pipeline that extracts temporal intent (dates, ranges, "before/after" ordering) from natural-language questions, retrieves relevant subgraphs and timelines from Neo4j, and prompts GPT-4o to synthesize accurate answers.
4. **Cypher Query Generation & Validation:**
   - Build safe, read-only Cypher query templates and/or LLM-assisted Text-to-Cypher chains that respect the Neo4j temporal schema without risking destructive database writes.
5. **API Documentation, Testing, and Verification:**
   - Maintain clear OpenAPI/Swagger documentation (automatically exposed by FastAPI), write unit and integration tests for retrieval and API endpoints, and verify answers against sample temporal graph data.

*Boundary rule:* I will not modify `ingestion/` or `extraction/` pipelines owned by other members, nor overwrite `graph/schema.cypher` without coordinating schema contracts with the team.

---

## 5. Explanation of Temporal RAG

To understand **Temporal RAG**, it helps to break it down step by step:

### 1. Standard RAG (Retrieval-Augmented Generation)
Normally, an AI model like GPT-4o only knows what it was trained on—it does **not** know your company's private logs, emails, or incident records. **RAG** fixes this by first **retrieving** relevant private records from a database and giving them to the LLM as context so it can **generate** a grounded answer.

### 2. Why Standard RAG Fails in Forensics
Standard RAG usually splits documents into text chunks and searches by keyword or semantic similarity. This causes major problems in forensic investigations:
- **Loss of relationships:** It cannot easily trace multi-hop connections (e.g., *Alice emailed Bob -> Bob accessed Server X -> Server X exported File Y*).
- **Blindness to time:** If a user asks *"Who had admin access to Server X between March 1 and March 5?"* or *"What happened immediately after User A logged in?"*, standard vector search treats a document from January and a document from March as equally relevant if their words look similar.

### 3. How GraphRAG and Temporal RAG Solve This
- **GraphRAG** stores data as **nodes** (e.g., `Person`, `Server`, `Event`, `Document`) and **edges/relationships** (e.g., `LOGGED_IN_TO`, `SENT_EMAIL`, `MODIFIED`) inside a graph database like **Neo4j**.
- **Temporal RAG** adds **time awareness** to every fact in the graph—for example, timestamps (`occurred_at`) or validity intervals (`valid_from`, `valid_to`) on events and relationships.

When an investigator asks a question, a **Temporal RAG Engine**:
1. Recognizes time expressions in the question (e.g., *"last Tuesday"*, *"before 14:00 UTC"*, *"between Q1 and Q2"*).
2. Queries Neo4j specifically for entities, relationships, and event sequences within that time window.
3. Orders the retrieved events chronologically so the LLM sees the exact timeline of cause and effect.
4. Instructs the LLM to cite the exact timestamps and graph evidence, reducing hallucinations.

---

## 6. How Python, FastAPI, LangChain, GPT-4o, Neo4j, and Cypher Work Together

Each technology in the ChronoGraph backend plays a specific, well-defined role:

| Technology | Role in Simple Terms | How It Fits Into ChronoGraph |
| --- | --- | --- |
| **Python** | The core programming language | Connects every library together, handles data validation, runs business logic, and executes tests. |
| **FastAPI** | The web API framework | Listens for HTTP requests (like `POST /query`), validates incoming JSON payloads with Pydantic, runs async endpoints efficiently, and returns structured JSON responses plus interactive `/docs` (Swagger UI). |
| **Neo4j** | The graph database | Stores the forensic knowledge graph (nodes, properties, relationships, and timestamps) as configured in `docker-compose.yml` (`neo4j:5-community` on Bolt port `7687`). |
| **Cypher** | Neo4j's query language | Works like SQL, but for graphs. It traverses patterns such as `(p:Person)-[r:ACCESSED]->(s:Server)` and filters by time (`WHERE r.timestamp >= $start AND r.timestamp <= $end`). |
| **LangChain** | The orchestration framework | Acts as the "glue" between FastAPI, Neo4j, and the LLM (`langchain`, `langchain-neo4j`). It manages prompt templates, converts natural-language questions into Cypher queries or structured parameters, runs Neo4j retrievals, and formats context for the LLM. |
| **GPT-4o** | The reasoning & language model | Accessed via `OPENAI_API_KEY`. It serves two planned roles: (1) helping interpret user intent / generate structured Cypher filters, and (2) reading the retrieved Neo4j timeline facts to write a clear, cited forensic answer. |

### Step-by-Step Request Lifecycle (Planned)

```text
1. Client / Frontend sends HTTP POST /query {"question": "What did Alice access on May 2?", ...}
        |
        v
2. FastAPI validates the request body and passes the question to the Temporal RAG service.
        |
        v
3. LangChain parses temporal constraints (e.g., date = May 2) and prepares a Cypher query
   (either via parameterized Cypher templates or GPT-4o Text-to-Cypher).
        |
        v
4. Python / Neo4j Driver executes the read-only Cypher query against Neo4j (bolt://localhost:7687).
        |
        v
5. Neo4j returns matching nodes, relationships, and chronologically ordered timestamps.
        |
        v
6. LangChain injects those verified graph records into a forensic prompt and calls GPT-4o.
        |
        v
7. GPT-4o generates a concise answer grounded strictly in the retrieved graph evidence.
        |
        v
8. FastAPI returns a structured JSON response (answer, timeline events, citations, Cypher metadata).
```

---

## 7. Expected API Functionality

Currently, **only `GET /health` is implemented**. All other endpoints listed below are **planned** for upcoming development weeks.

### Endpoint Inventory (Current vs. Planned)

| Endpoint | Method | Status | Purpose |
| --- | --- | --- | --- |
| `/health` | `GET` | **Existing** | Returns `{"status": "ok"}` to confirm the FastAPI server is running. (Planned enhancement: include Neo4j connection health status.) |
| `/api/v1/query` | `POST` | **Planned** | Main Temporal RAG endpoint. Accepts a natural-language forensic question and optional `start_time` / `end_time` filters; returns the synthesized answer, supporting graph evidence, timestamps, and source references. |
| `/api/v1/timeline` | `GET` / `POST` | **Planned** | Retrieves a chronological sequence of events for a specific entity (e.g., person, host, or case ID) within a specified time window without requiring full LLM summarization. |
| `/api/v1/entities/{entity_id}/neighbors` | `GET` | **Planned** | Explores connected entities and time-stamped relationships around a given node for graph visualization in the frontend. |
| `/api/v1/cypher/preview` *(optional / dev)* | `POST` | **Planned** | Optional diagnostic endpoint (read-only) to inspect the generated Cypher query and raw graph records during debugging. |

### Planned Request & Response Design Principles
- **Strict Read-Only Safety:** Any dynamically generated Cypher executed by the RAG API must forbid mutating clauses (`CREATE`, `MERGE`, `DELETE`, `SET`, `REMOVE`, `DROP`) so user queries can never alter forensic evidence.
- **Structured Citations:** Every answer returned by `/api/v1/query` should include both the human-readable explanation and the underlying evidence objects (node IDs, event types, timestamps, and source artifact references).
- **Graceful Fallbacks:** If Neo4j has no matching records for a time window, the API should explicitly report that no evidence was found rather than letting GPT-4o guess.

---

## 8. Dependencies on Data Ingestion and Graph Extraction Modules

The Temporal RAG Engine sits **downstream** of the data ingestion, extraction, and graph modeling modules. Because `rag/` only reads and reasons over data stored in Neo4j, its accuracy depends directly on upstream design choices.

```text
[ingestion/]  --->  [extraction/]  --->  [graph/ + Neo4j]  --->  [rag/ (Member 3)]  --->  [frontend/]
 Raw Artifacts       Entities &           Schema, Indexes,        Temporal RAG &           Web UI
 & Timestamps        Temporal Links       & Stored Graph          FastAPI Endpoints
```

### Key Cross-Module Dependencies

1. **Dependency on `ingestion/` (Data Ingestion & Airflow Pipelines):**
   - **Timestamp Normalization:** Upstream ingestion must preserve reliable timestamps (preferably ISO-8601 UTC format, e.g., `2026-05-02T14:30:00Z`) and source metadata (file name, log source, ingestion batch ID).
   - **Data Availability:** Without ingested artifacts, Neo4j remains empty, limiting Member 3 testing to synthetic/mock graph fixtures.

2. **Dependency on `extraction/` (LlamaIndex + Ollama Extraction Pipeline):**
   - **Consistent Entity & Event Naming:** The RAG engine needs predictable labels (e.g., `Person`, `System`, `Event`, `Document`) and relationship types.
   - **Temporal Attributes:** Extracted events and relationships must include standardized temporal fields (such as `timestamp`, `valid_from`, `valid_to`, or sequence links like `NEXT_EVENT` / `OCCURRED_AT`) so Cypher queries can filter and sort chronologically.
   - **Provenance Links:** Keeping source text snippets or document IDs on graph nodes/edges allows the RAG API to provide verifiable forensic citations.

3. **Dependency on `graph/` (`graph/schema.cypher`):**
   - **Shared Schema Contract:** Before writing final Cypher retrieval templates or configuring LangChain's `Neo4jGraph` schema inspection, Member 3 needs the finalized node labels, relationship types, property names, and indexes defined in `graph/schema.cypher`.
   - **Performance Indexes:** Proper Neo4j constraints and temporal property indexes ensure `/query` and `/timeline` endpoints respond quickly as the graph grows.

### How Member 3 Can Unblock Early Development
While `ingestion/`, `extraction/`, and `graph/schema.cypher` are still placeholders, Member 3 can proceed safely by:
- Defining a **draft API & schema contract** with the team early in Week 1.
- Creating **local seed test fixtures** (only in test scripts or isolated dev scripts—without overwriting `graph/schema.cypher`) to test Neo4j connectivity and Temporal RAG queries independently.

---

## 9. Four-Week Development Roadmap

This roadmap outlines a realistic, incremental 4-week plan for Member 3, clearly separating **Week 1 foundations** from **advanced Temporal RAG and integration**.

| Week | Focus Area | Planned Tasks & Milestones |
| --- | --- | --- |
| **Week 1** | **Project Analysis, Environment & Neo4j Connectivity** | - **Day 1 (Current):** Complete project analysis and `docs/MEMBER3_PROJECT_OVERVIEW.md`.<br>- Coordinate with team on draft Neo4j temporal schema contract (node labels, timestamp format, relationship properties).<br>- Set up Python virtual environment, `.env` loading, and verify local Neo4j container (`docker compose up -d`).<br>- Upgrade `rag/requirements.txt` (e.g., `pydantic-settings`, `neo4j`, `langchain`, `langchain-neo4j`, `langchain-openai`, `pytest`).<br>- Enhance `/health` to verify live Neo4j connectivity. |
| **Week 2** | **Core Retrieval & Cypher Query Layer** | - Implement structured FastAPI project layout inside `rag/` (config, database client, schemas, services, routers).<br>- Build parameterized, read-only Cypher query helpers for entity lookup and time-window filtering (`start_time`, `end_time`).<br>- Implement the `/api/v1/timeline` endpoint returning chronologically ordered events from sample graph data.<br>- Add read-only Cypher validation guards to block any write/destructive queries. |
| **Week 3** | **Temporal RAG Engine (LangChain + GPT-4o)** | - Integrate `langchain-neo4j` and `langchain-openai` (GPT-4o).<br>- Implement temporal intent parsing (converting natural-language time expressions into explicit UTC date/time bounds).<br>- Build hybrid retrieval combining graph traversal (Cypher) with semantic/keyword matching where applicable.<br>- Implement `POST /api/v1/query` with grounded forensic prompt templates that enforce citations, timestamps, and "insufficient evidence" handling. |
| **Week 4** | **Integration, Testing, Hardening & Delivery** | - Connect with real data ingested and extracted by `ingestion/`, `extraction/`, and `graph/` modules.<br>- Align API response formats and CORS configuration with `frontend/` requirements.<br>- Write automated unit and integration tests (`pytest`) covering health checks, temporal filtering, Cypher safety, and RAG responses.<br>- Finalize `rag/README.md`, API documentation, and demo scenarios for final project presentation. |

---

## 10. Expected Final Deliverables

By the end of the 4-week development cycle, Member 3 is expected to deliver the following artifacts inside the repository:

1. **Production-Ready Backend API (`rag/`):**
   - Modular FastAPI service with configuration management, Neo4j connection pooling/lifecycle, CORS middleware, and structured error handling.
   - Working endpoints: `GET /health` (with DB status), `POST /api/v1/query`, `GET /api/v1/timeline`, and supporting entity/graph exploration endpoints.
2. **Temporal RAG Engine:**
   - LangChain + GPT-4o orchestration pipeline capable of answering time-bounded, multi-hop forensic questions using Neo4j graph data.
   - Safe, read-only Cypher execution layer with clear prompt engineering to minimize hallucinations and include source/timestamp citations.
3. **Updated Dependency & Configuration Files:**
   - Complete `rag/requirements.txt` with pinned/compatible versions for FastAPI, LangChain, Neo4j, and OpenAI SDKs.
   - Updated `.env` documentation (without committing secret keys).
4. **Automated Test Suite (`rag/tests/`):**
   - `pytest` unit tests (mocked Neo4j/LLM for fast CI checks) and integration tests verifying end-to-end retrieval against a local Neo4j instance.
5. **Technical & API Documentation:**
   - This Day 1 overview (`docs/MEMBER3_PROJECT_OVERVIEW.md`).
   - Updated `rag/README.md` with setup instructions, environment variables, sample `curl` requests, and OpenAPI schema details.
