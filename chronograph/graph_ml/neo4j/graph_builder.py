from typing import Optional

from loguru import logger
from neo4j import Driver

from graph_ml.extraction.relation_extractor import Triple
from graph_ml.neo4j.connection import get_driver
from graph_ml.neo4j.constraints import NODE_LABELS, RELATION_TYPES, apply_schema

ALLOWED_NODE_LABELS = set(NODE_LABELS)
ALLOWED_RELATIONS = set(RELATION_TYPES)


class GraphBuilder:
    """Persists validated Knowledge Graph triples into Neo4j."""

    def __init__(self, driver: Optional[Driver] = None, ensure_schema: bool = True):
        self.driver = driver or get_driver()
        if ensure_schema:
            apply_schema()

    def insert_triple(self, triple: Triple) -> bool:
        """Upsert a single validated triple into Neo4j. Returns True if persisted."""
        subject_label = triple.subject.type
        object_label = triple.object.type
        relation = triple.relation

        if subject_label not in ALLOWED_NODE_LABELS:
            logger.warning(f"Skipping triple with unsupported subject label: {subject_label}")
            return False
        if object_label not in ALLOWED_NODE_LABELS:
            logger.warning(f"Skipping triple with unsupported object label: {object_label}")
            return False
        if relation not in ALLOWED_RELATIONS:
            logger.warning(f"Skipping triple with unsupported relation type: {relation}")
            return False

        # Labels and relationship types are whitelisted above before formatting Cypher.
        query = f"""
        MERGE (s:{subject_label} {{name: $subject_name}})
        ON CREATE SET s.first_seen = $timestamp
        MERGE (o:{object_label} {{name: $object_name}})
        ON CREATE SET o.first_seen = $timestamp
        MERGE (s)-[r:{relation} {{source_id: $source_id, timestamp: $timestamp}}]->(o)
        SET r.confidence = $confidence,
            r.evidence = $evidence
        """

        with self.driver.session() as session:
            session.run(
                query,
                subject_name=triple.subject.name,
                object_name=triple.object.name,
                source_id=triple.source_id,
                timestamp=triple.timestamp,
                confidence=triple.confidence,
                evidence=triple.evidence,
            )
        return True

    def insert_triples(self, triples: list[Triple]) -> int:
        """Persist a list of triples and return the count successfully written."""
        inserted = 0
        for triple in triples:
            try:
                if self.insert_triple(triple):
                    inserted += 1
            except Exception as e:
                logger.error(f"Failed to insert triple from {triple.source_id}: {e}")
        return inserted
