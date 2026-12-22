"""Health check and database connectivity router for ChronoGraph RAG API."""

from typing import Any

from fastapi import APIRouter

from app.database import get_neo4j_client

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check() -> dict[str, str]:
    """Return basic service health status."""
    return {"status": "ok"}


@router.get("/health/db")
def database_health_check() -> dict[str, Any]:
    """Check Neo4j connectivity safely without exposing credentials."""
    client = get_neo4j_client()
    try:
        db_status = client.verify_connectivity()
    finally:
        client.close()

    return {
        "status": "ok" if db_status["connected"] else "degraded",
        "neo4j": db_status,
    }
