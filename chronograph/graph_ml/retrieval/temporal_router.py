from datetime import datetime, timezone
from typing import Optional

from loguru import logger
from neo4j import Driver

from graph_ml.neo4j.connection import get_driver
from graph_ml.retrieval.nl_to_cypher import NLToCypherTranslator, validate_read_only_cypher

_UTC_MIN = datetime.min.replace(tzinfo=timezone.utc)


def _parse_ts(record: dict) -> datetime:
    """Extract and normalize a record timestamp to UTC-aware datetime for safe sorting."""
    rel = record.get("r")
    rel_ts = rel.get("timestamp", "") if hasattr(rel, "get") else ""
    ts = record.get("timestamp") or rel_ts
    if not ts:
        return _UTC_MIN

    try:
        if hasattr(ts, "to_native"):
            dt = ts.to_native()
        else:
            dt = datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return _UTC_MIN


class TemporalRouter:
    """
    Core retrieval engine:
    1. Translates NL question → Cypher
    2. Executes against Neo4j
    3. Returns chronologically sorted subgraph for GPT-4o synthesis
    """

    def __init__(
        self,
        driver: Optional[Driver] = None,
        translator: Optional[NLToCypherTranslator] = None,
    ):
        self.driver = driver or get_driver()
        self.translator = translator or NLToCypherTranslator()

    def retrieve(self, question: str) -> dict:
        """
        Returns:
          - subgraph:  list of triples sorted by timestamp
          - cypher:    the generated query (for transparency/debugging)
          - metadata:  counts, time range covered
        """
        cypher = validate_read_only_cypher(self.translator.translate(question))

        try:
            with self.driver.session() as session:
                result = session.run(cypher)
                records = [dict(r) for r in result]

            sorted_records = sorted(records, key=_parse_ts)
            valid_timestamps = [ts for ts in (_parse_ts(r) for r in sorted_records) if ts != _UTC_MIN]

            logger.info(f"✅ Retrieved {len(sorted_records)} records for question: '{question[:50]}...'")

            return {
                "subgraph": sorted_records,
                "cypher": cypher,
                "metadata": {
                    "total_records": len(sorted_records),
                    "time_range": {
                        "earliest": valid_timestamps[0].isoformat() if valid_timestamps else None,
                        "latest":   valid_timestamps[-1].isoformat() if valid_timestamps else None,
                    },
                },
            }

        except Exception as e:
            logger.error(f"Cypher execution failed: {e}\nQuery was:\n{cypher}")
            raise
