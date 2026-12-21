"""Neo4j graph database connection wrapper for ChronoGraph RAG backend.

Provides safe, lazy connection management, health checks, and strictly
read-only Cypher query execution.
"""

from typing import Any

from neo4j import Driver, GraphDatabase
from neo4j.exceptions import Neo4jError

from app.config import Settings, get_settings
from app.retrieval.cypher_prototypes import is_read_only_cypher


class ReadOnlyQueryError(ValueError):
    """Raised when a mutating or unsafe Cypher query is blocked."""


class Neo4jConnectionError(RuntimeError):
    """Raised when Neo4j cannot be reached or a query fails."""


class Neo4jClient:
    """Thin wrapper around the official Neo4j Python driver."""

    def __init__(
        self,
        settings: Settings | None = None,
        driver: Driver | None = None,
    ) -> None:
        self._settings = settings or get_settings()
        self._driver: Driver | None = driver

    @property
    def is_open(self) -> bool:
        """Return True if a Neo4j driver instance is currently initialized."""
        return self._driver is not None

    def connect(self) -> Driver:
        """Create the Neo4j driver if not already connected."""
        if self._driver is not None:
            return self._driver

        if not self._settings.is_neo4j_configured:
            raise Neo4jConnectionError(
                "Neo4j credentials are not configured. Check NEO4J_URI, "
                "NEO4J_USER, and NEO4J_PASSWORD in your environment."
            )

        self._driver = GraphDatabase.driver(
            self._settings.neo4j_uri,
            auth=(self._settings.neo4j_user, self._settings.neo4j_password),
        )
        return self._driver

    def close(self) -> None:
        """Close the Neo4j driver if open."""
        if self._driver is not None:
            self._driver.close()
            self._driver = None

    def __enter__(self) -> "Neo4jClient":
        self.connect()
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.close()

    def verify_connectivity(self) -> dict[str, Any]:
        """Safely check whether Neo4j is reachable without crashing callers."""
        if not self._settings.is_neo4j_configured and self._driver is None:
            return {
                "connected": False,
                "uri": self._settings.neo4j_uri,
                "detail": "Neo4j credentials not configured",
            }

        try:
            driver = self.connect()
            driver.verify_connectivity()
            return {
                "connected": True,
                "uri": self._settings.neo4j_uri,
                "detail": "Connected",
            }
        except (Neo4jError, OSError, Neo4jConnectionError) as exc:
            return {
                "connected": False,
                "uri": self._settings.neo4j_uri,
                "detail": str(exc),
            }

    def execute_read(
        self,
        query: str,
        parameters: dict[str, Any] | None = None,
    ) -> list[dict[str, Any]]:
        """Execute a validated read-only Cypher query and return record dicts."""
        if not is_read_only_cypher(query):
            raise ReadOnlyQueryError(
                "Blocked non-read-only Cypher query. Only MATCH/RETURN read "
                "queries are permitted in the Temporal RAG engine."
            )

        driver = self.connect()
        params = parameters or {}
        try:
            with driver.session(database=self._settings.neo4j_database) as session:
                return session.execute_read(
                    lambda tx: [record.data() for record in tx.run(query, params)]
                )
        except (Neo4jError, OSError) as exc:
            raise Neo4jConnectionError(f"Neo4j query failed: {exc}") from exc


def get_neo4j_client(settings: Settings | None = None) -> Neo4jClient:
    """Create a Neo4jClient configured from application settings."""
    return Neo4jClient(settings=settings)
