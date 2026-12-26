from datetime import datetime, timezone
from loguru import logger
from graph_ml.neo4j.connection import get_driver
from graph_ml.retrieval.nl_to_cypher import NLToCypherTranslator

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

    def __init__(self):
        self.driver = get_driver()
        self.translator = NLToCypherTranslator()

    def retrieve(self, question: str) -> dict:
        """
        Returns:
          - subgraph:  list of triples sorted by timestamp
          - cypher:    the generated query (for transparency/debugging)
          - metadata:  counts, time range covered
        """
        cypher = self.translator.translate(question)

        try:
            with self.driver.session() as session:
                result = session.run(cypher)
                records = [dict(r) for r in result]

            sorted_records = sorted(records, key=_parse_ts)

            logger.info(f"✅ Retrieved {len(sorted_records)} records for question: '{question[:50]}...'")

            return {
                "subgraph": sorted_records,
                "cypher": cypher,
                "metadata": {
                    "total_records": len(sorted_records),
                    "time_range": {
                        "earliest": str(_parse_ts(sorted_records[0])) if sorted_records else None,
                        "latest":   str(_parse_ts(sorted_records[-1])) if sorted_records else None,
                    },
                },
            }

        except Exception as e:
            logger.error(f"Cypher execution failed: {e}\nQuery was:\n{cypher}")
            raise
