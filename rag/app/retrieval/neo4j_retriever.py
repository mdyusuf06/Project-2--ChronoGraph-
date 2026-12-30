"""Neo4j Cypher retrieval module with safe AWS-to-GCP mock data fallback."""

from dataclasses import dataclass, field
from typing import Any

from app.config import Settings, get_settings
from app.database import Neo4jClient, Neo4jConnectionError, ReadOnlyQueryError
from app.rag.cypher_generator import GeneratedCypher
from app.retrieval.cypher_prototypes import get_cypher_prototype, is_read_only_cypher
from app.retrieval.mock_data import query_mock_events


@dataclass(frozen=True)
class RetrievalResult:
    """Output of executing a generated Cypher query against Neo4j or mock data."""

    records: list[dict[str, Any]] = field(default_factory=list)
    source: str = "mock"
    cypher_used: str = ""
    parameters: dict[str, Any] = field(default_factory=dict)
    fallback_reason: str | None = None


class Neo4jRetriever:
    """Executes validated read-only Cypher queries against Neo4j."""

    def __init__(
        self,
        client: Neo4jClient | None = None,
        settings: Settings | None = None,
        allow_mock_fallback: bool = True,
    ) -> None:
        self._settings = settings or get_settings()
        self._client = client or Neo4jClient(settings=self._settings)
        self._allow_mock_fallback = allow_mock_fallback

    def retrieve(
        self,
        generated: GeneratedCypher,
        limit: int = 25,
    ) -> RetrievalResult:
        """Execute generated Cypher against Neo4j, falling back to mock data if needed."""
        if not is_read_only_cypher(generated.cypher):
            raise ReadOnlyQueryError(
                "Blocked non-read-only Cypher query before retrieval."
            )

        try:
            rows = self._client.execute_read(generated.cypher, generated.parameters)
            if rows:
                return RetrievalResult(
                    records=rows[:limit],
                    source="neo4j",
                    cypher_used=generated.cypher,
                    parameters=generated.parameters,
                    fallback_reason=None,
                )
            fallback_reason = "Neo4j returned no matching records; using mock dataset."
        except Neo4jConnectionError as exc:
            if not self._allow_mock_fallback:
                raise
            fallback_reason = f"Neo4j unavailable ({exc}); using mock dataset."

        if not self._allow_mock_fallback:
            return RetrievalResult(
                records=[],
                source="neo4j",
                cypher_used=generated.cypher,
                parameters=generated.parameters,
                fallback_reason=None,
            )

        mock_rows = query_mock_events(
            entities=generated.understanding.entities,
            start_time=generated.parameters.get("start_time"),
            end_time=generated.parameters.get("end_time"),
            intent=generated.understanding.intent,
            limit=limit,
        )
        return RetrievalResult(
            records=mock_rows,
            source="mock",
            cypher_used=generated.cypher,
            parameters=generated.parameters,
            fallback_reason=fallback_reason,
        )

    def retrieve_with_prototype(
        self,
        prototype_name: str,
        parameters: dict[str, Any] | None = None,
        limit: int = 25,
    ) -> RetrievalResult:
        """Execute one of the Day 5 Cypher prototypes directly."""
        prototype = get_cypher_prototype(prototype_name)
        merged_params = {key: None for key in prototype.parameters}
        if "limit" in merged_params:
            merged_params["limit"] = limit
        if parameters:
            merged_params.update(parameters)

        generated = GeneratedCypher(
            cypher=prototype.query,
            parameters=merged_params,
            mode="template",
            prototype_name=prototype.name,
        )
        return self.retrieve(generated, limit=limit)
