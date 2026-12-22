"""
Run once at startup to enforce schema constraints.
Ensures data integrity before any triples are inserted.
"""
from graph_ml.neo4j.connection import get_driver
from loguru import logger

CONSTRAINTS = [
    # Uniqueness constraints
    "CREATE CONSTRAINT person_name IF NOT EXISTS FOR (p:Person) REQUIRE p.name IS UNIQUE",
    "CREATE CONSTRAINT tech_name IF NOT EXISTS FOR (t:Technology) REQUIRE t.name IS UNIQUE",
    "CREATE CONSTRAINT decision_id IF NOT EXISTS FOR (d:Decision) REQUIRE d.id IS UNIQUE",

    # Indexes for fast temporal queries (THE most important for ChronoGraph)
    "CREATE INDEX rel_timestamp IF NOT EXISTS FOR ()-[r:ADVOCATED_FOR]-() ON (r.timestamp)",
    "CREATE INDEX rel_source    IF NOT EXISTS FOR ()-[r:ADVOCATED_FOR]-() ON (r.source_id)",
    "CREATE INDEX node_created  IF NOT EXISTS FOR (n:Person) ON (n.first_seen)",
]

def apply_schema():
    driver = get_driver()
    with driver.session() as session:
        for constraint in CONSTRAINTS:
            try:
                session.run(constraint)
                logger.info(f"✅ Applied: {constraint[:60]}...")
            except Exception as e:
                logger.warning(f"Schema statement skipped (may already exist): {e}")

if __name__ == "__main__":
    apply_schema()
