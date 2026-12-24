from typing import Any, Optional, Union

from loguru import logger

from data_engineering.schemas.raw_schemas import RawMessage
from graph_ml.extraction.relation_extractor import RelationExtractor
from graph_ml.neo4j.graph_builder import GraphBuilder


class TriplePipeline:
    """Orchestrates relation extraction and Neo4j graph persistence for message batches."""

    def __init__(
        self,
        extractor: Optional[RelationExtractor] = None,
        graph_builder: Optional[GraphBuilder] = None,
    ):
        self.extractor = extractor or RelationExtractor()
        self.graph_builder = graph_builder or GraphBuilder()

    @staticmethod
    def _normalize_message(message: Union[dict[str, Any], RawMessage], source: Optional[str]) -> dict[str, Any]:
        payload = message.model_dump(mode="json") if isinstance(message, RawMessage) else dict(message)
        if source and not payload.get("source"):
            payload["source"] = source
        return payload

    def process_batch(
        self,
        messages: list[Union[dict[str, Any], RawMessage]],
        source: Optional[str] = None,
    ) -> int:
        """Extract triples from a batch of messages and persist them to Neo4j."""
        total_inserted = 0

        for item in messages:
            msg_dict = self._normalize_message(item, source)
            result = self.extractor.extract(msg_dict)
            if result.triples:
                total_inserted += self.graph_builder.insert_triples(result.triples)

        logger.info(
            f"✅ Processed {len(messages)} messages (source={source or 'mixed'}), "
            f"stored {total_inserted} triples"
        )
        return total_inserted
