# ChronoGraph

**Temporal GraphRAG for Enterprise Forensics**

ChronoGraph is a temporal knowledge-graph and retrieval-augmented generation (GraphRAG) platform designed for enterprise forensic investigations. It ingests time-stamped artifacts, extracts entities and temporal relationships, persists them in a Neo4j temporal graph, and exposes an investigative RAG API and frontend.

## Repository Structure

| Folder / File | Purpose |
| --- | --- |
| `ingestion/` | Python & Apache Airflow DAGs for enterprise artifact ingestion |
| `extraction/` | Entity, event, and temporal relation extraction using LlamaIndex + Ollama |
| `graph/` | Neo4j schema definitions, constraints, indexes, and Cypher query templates |
| `rag/` | LangChain + FastAPI retrieval and forensic Q&A service (`/health` endpoint) |
| `frontend/` | Next.js + Tailwind CSS web interface (placeholder) |
| `docs/` | Project documentation and `ChronoGraph_Project_Report.pdf` |
| `docker-compose.yml` | Local infrastructure stack (Neo4j service) |
| `.env.example` | Environment variable template |

## Setup Steps

1. **Clone the repository**
   ```bash
   git clone <remote-url>
   cd chronograph
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Update `.env` with your Neo4j credentials and API keys.

3. **Start Neo4j**
   ```bash
   docker compose up -d
   ```
   Neo4j Browser will be available at `http://localhost:7474` and Bolt at `bolt://localhost:7687`.

4. **Run the RAG API placeholder**
   ```bash
   cd rag
   pip install -r requirements.txt
   uvicorn main:app --reload
   ```
   Verify the health check at `http://localhost:8000/health`.

## Module Owners

| Team Member | Role / Module | Directory |
| --- | --- | --- |
| Member 1 (TBD) | Data Ingestion & Airflow Pipelines | `ingestion/` |
| Member 2 (TBD) | Temporal Entity & Relation Extraction | `extraction/` |
| Member 3 (TBD) | Neo4j Graph Modeling & Cypher Queries | `graph/` |
| Member 4 (TBD) | Temporal GraphRAG API & Frontend | `rag/`, `frontend/` |
