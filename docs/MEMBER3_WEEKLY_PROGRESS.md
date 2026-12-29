# ChronoGraph — Member 3 Weekly Progress Log

**Role:** Member 3 — Temporal RAG Engine and Backend API  
**Branch:** `raksha`  
**Module Scope:** `rag/` and Member 3 documentation (`docs/`)

---

## Week 1: Foundation and Backend Setup (Days 1–7)

**Goal:** Understand the architecture, set up Python and dependencies, study the Neo4j temporal schema, prototype Cypher queries, build the Neo4j connection module, and verify backend connectivity.

| Day | Status | Summary | Commit |
| --- | --- | --- | --- |
| **Day 1** | Completed | Inspected repository and created `docs/MEMBER3_PROJECT_OVERVIEW.md` | `docs: add temporal RAG project overview` |
| **Day 2** | Completed | Configured `rag/requirements.txt` and set up local `rag/.venv` with FastAPI, LangChain, Neo4j, OpenAI, SSE, and pytest | `chore: initialize temporal RAG backend` |
| **Day 3** | Completed | Created modular backend package structure under `rag/app/` and `rag/tests/` with `/health` check | `feat: add backend module structure` |
| **Day 4** | Completed | Documented shared Neo4j nodes, edges, temporal fields, and index checklist in `docs/NEO4J_GRAPH_SCHEMA.md` | `docs: document Neo4j graph schema` |
| **Day 5** | Completed | Implemented 5 parameterized read-only Cypher prototypes and safety checks in `rag/app/retrieval/cypher_prototypes.py` | `feat: add initial Cypher query prototypes` |
| **Day 6** | Completed | Added `pydantic-settings` config (`rag/app/config.py`) and read-only `Neo4jClient` (`rag/app/database.py`) | `feat: add Neo4j connection module` |
| **Day 7** | Completed | Added `GET /health/db` diagnostics, mocked Neo4j connectivity tests (`rag/tests/test_database.py`), and Week 1 summary | `test: verify backend database connectivity` |

### Week 1 Verification Summary
- All unit tests under `rag/tests/` pass using `rag\.venv\Scripts\python.exe -m pytest rag/tests -v`.
- No files owned by other team members (`ingestion/`, `extraction/`, `graph/`, `frontend/`) were modified.
- Ready to begin **Week 2 (Query Understanding & API Development)** starting with Day 8 request/response schemas.

---

## Week 2: Query Understanding and API Development (Days 8–14)

**Goal:** Build request/response schemas, extract entities and time ranges, classify forensic intents, create schema-aware Text-to-Cypher prompts and generation, and expose a tested `/ask` API endpoint.

| Day | Status | Summary | Commit |
| --- | --- | --- | --- |
| **Day 8** | Completed | Defined Pydantic models (`AskRequest`, `QueryUnderstanding`, `Citation`, `Subgraph`, `AskResponse`) in `rag/app/schemas.py` | `feat: add question request schema` |
| **Day 9** | Completed | Implemented entity normalization and ISO time-range parsing in `rag/app/rag/entity_extractor.py` | `feat: implement query entity extraction` |
| **Day 10** | Completed | Implemented intent classification (`who`, `why`, `when`, `evolution`, `what`, `general`) in `rag/app/rag/intent_classifier.py` | `feat: add query intent classification` |
| **Day 11** | Completed | Created schema-aware LangChain Text-to-Cypher and retry prompt templates in `rag/app/prompts/cypher_prompts.py` | `feat: add text to Cypher prompts` |
| **Day 12** | Completed | Implemented NL-to-Cypher generator with read-only validation, retry, and prototype fallback in `rag/app/rag/cypher_generator.py` | `feat: implement natural language to Cypher` |
| **Day 13** | Completed | Added `POST /ask` router (`rag/app/routes/ask.py`) and CORS configuration in `rag/main.py` | `feat: add initial ask API endpoint` |
| **Day 14** | Completed | Added `/ask` API endpoint integration tests (`rag/tests/test_ask_api.py`) and updated Week 2 summary | `test: add ask API endpoint tests` |

### Week 2 Verification Summary
- `POST /ask` accepts natural-language forensic questions, extracts entities + time bounds + intent, generates read-only Cypher queries, and returns the shared `{answer, citations, subgraph}` contract.
- Ready to begin **Week 3 (Temporal RAG Engine & Citations)** starting with Day 15 Neo4j retrieval integration.
