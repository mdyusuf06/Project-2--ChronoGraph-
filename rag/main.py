"""FastAPI application entrypoint for ChronoGraph Temporal RAG service."""

from fastapi import FastAPI

from app.routes.health import router as health_router

# TODO: Integrate LangChain + Neo4j Temporal GraphRAG pipeline and /ask routes.
app = FastAPI(title="ChronoGraph RAG API", version="0.1.0")
app.include_router(health_router)
