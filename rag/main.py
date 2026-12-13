"""Placeholder FastAPI application for ChronoGraph RAG service."""

from fastapi import FastAPI

# TODO: Integrate LangChain + Neo4j Temporal GraphRAG pipeline.
app = FastAPI(title="ChronoGraph RAG API", version="0.1.0")


@app.get("/health")
def health_check() -> dict[str, str]:
    """Health check endpoint."""
    return {"status": "ok"}
