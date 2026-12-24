from neo4j import GraphDatabase, Driver
from functools import lru_cache
from loguru import logger
from config.settings import get_settings


@lru_cache(maxsize=1)
def get_driver() -> Driver:
    """Singleton Neo4j driver — reused across the entire app"""
    settings = get_settings()
    driver = GraphDatabase.driver(
        settings.neo4j_uri,
        auth=(settings.neo4j_user, settings.neo4j_password)
    )
    # Verify connectivity on startup
    driver.verify_connectivity()
    logger.info(f"✅ Connected to Neo4j at {settings.neo4j_uri}")
    return driver
