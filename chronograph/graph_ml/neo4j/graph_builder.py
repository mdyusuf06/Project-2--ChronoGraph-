from typing import Optional

from loguru import logger
from neo4j import Driver

from graph_ml.extraction.relation_extractor import Triple
from graph_ml.neo4j.connection import get_driver
from graph_ml.neo4j.constraints import NODE_LABELS, RELATION_TYPES, apply_schema

ALLOWED_NODE_LABELS = set(NODE_LABELS)
ALLOWED_RELATIONS = set(RELATION_TYPES)


class GraphBuilder:
    """
    Injects extracted triples into Neo4j.
    Design principle: MERGE (not CREATE) to avoid duplicate nodes and edges.
    Every edge carries timestamp + source_id for temporal forensics.
    """

    def __init__(self, driver: Optional[Driver] = None, ensure_schema: bool = True):
        self.driver = driver or get_driver()
        if ensure_schema:
            apply_schema(self.driver)

    def insert_triple(self, triple: Triple) -> bool:
        """
        Upsert a single triple into Neo4j.
        MERGE ensures idempotency — safe to re-run ingestion.
        """
        subject_type = triple.subject.type
        object_type = triple.object.type
        relation = triple.relation

        if subject_type not in ALLOWED_NODE_LABELS:
            logger.warning(f"Skipping triple with unsupported subject label: {subject_type}")
            return False
        if object_type not in ALLOWED_NODE_LABELS:
            logger.warning(f"Skipping triple with unsupported object label: {object_type}")
            return False
        if relation not in ALLOWED_RELATIONS:
            logger.warning(f"Skipping triple with unsupported relation type: {relation}")
            return False

        # Labels and relationship types are whitelisted above before formatting Cypher.
        query = f"""
        MERGE (s:{subject_type} {{name: $subject_name}})
        ON CREATE SET s.first_seen = $timestamp, s.source = $source_id

        MERGE (o:{object_type} {{name: $object_name}})
        ON CREATE SET o.first_seen = $timestamp, o.source = $source_id

        MERGE (s)-[r:{relation} {{
            timestamp: $timestamp,
            source_id: $source_id
        }}]->(o)
        SET r.confidence = $confidence,
            r.evidence = $evidence

        RETURN elementId(r) AS rel_id
        """

        with self.driver.session() as session:
            result = session.run(query, {
                "subject_name": triple.subject.name,
                "object_name": triple.object.name,
                "timestamp": triple.timestamp.isoformat(),
                "source_id": triple.source_id,
                "confidence": triple.confidence,
                "evidence": triple.evidence or "",
            })
            record = result.single()
            if record:
                logger.debug(
                    f"Inserted: ({triple.subject.name})"
                    f"-[{triple.relation}]->"
                    f"({triple.object.name}) @ {triple.timestamp.date()}"
                )
        return True

    def insert_batch(self, triples: list[Triple]) -> int:
        """Insert a list of triples, returning the count of successful insertions."""
        success = 0
        for triple in triples:
            try:
                if self.insert_triple(triple):
                    success += 1
            except Exception as e:
                logger.error(f"Failed to insert triple {triple.source_id}: {e}")
        logger.info(f"✅ Inserted {success}/{len(triples)} triples into Neo4j")
        return success
