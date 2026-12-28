"""
Run once at startup to enforce schema constraints.
Ensures data integrity before any triples are inserted.
"""
from typing import Optional

from loguru import logger
from neo4j import Driver

from graph_ml.neo4j.connection import get_driver

NODE_LABELS = ("Person", "Technology", "Platform", "Decision", "Event", "Team")
RELATION_TYPES = (
    "ADVOCATED_FOR",
    "ARGUED_AGAINST",
    "COMMITTED_CODE",
    "RAISED_CONCERN",
    "MADE_DECISION",
    "REPLACED_BY",
    "WORKED_WITH",
    "OWNS",
)

CONSTRAINTS = [
    # Uniqueness constraints aligned with GraphNode(name, type)
    *[
        f"CREATE CONSTRAINT {label.lower()}_name IF NOT EXISTS FOR (n:{label}) REQUIRE n.name IS UNIQUE"
        for label in NODE_LABELS
    ],
    # Temporal and source indexes across all allowed relation types
    *[
        f"CREATE INDEX {rel.lower()}_timestamp IF NOT EXISTS FOR ()-[r:{rel}]-() ON (r.timestamp)"
        for rel in RELATION_TYPES
    ],
    *[
        f"CREATE INDEX {rel.lower()}_source IF NOT EXISTS FOR ()-[r:{rel}]-() ON (r.source_id)"
        for rel in RELATION_TYPES
    ],
    "CREATE INDEX node_created IF NOT EXISTS FOR (n:Person) ON (n.first_seen)",
]


def apply_schema(driver: Optional[Driver] = None):
    """Apply Neo4j uniqueness constraints and temporal/source indexes."""
    active_driver = driver or get_driver()
    with active_driver.session() as session:
        for constraint in CONSTRAINTS:
            try:
                session.run(constraint)
                logger.info(f"✅ Applied: {constraint[:60]}...")
            except Exception as e:
                logger.warning(f"Schema statement skipped (may already exist): {e}")


if __name__ == "__main__":
    apply_schema()
