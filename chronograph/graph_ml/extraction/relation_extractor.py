import json
from pathlib import Path
from datetime import datetime
from pydantic import BaseModel
from typing import Optional
from llama_index.llms.ollama import Ollama
from loguru import logger
from config.settings import get_settings

settings = get_settings()

# ── Output Schemas ─────────────────────────────────────────────────────────────
class GraphNode(BaseModel):
    name: str
    type: str    # Person | Technology | Decision | etc.

class Triple(BaseModel):
    subject: GraphNode
    relation: str
    object: GraphNode
    timestamp: datetime
    source_id: str
    confidence: float = 1.0
    evidence: Optional[str] = None

class ExtractionResult(BaseModel):
    triples: list[Triple]
    source_id: str
    processing_time_ms: float


class RelationExtractor:
    def __init__(self):
        self.llm = Ollama(
            model=settings.ollama_model,
            base_url=settings.ollama_base_url,
            request_timeout=120.0,
            json_mode=True      # enforce JSON output
        )
        # Load the prompt template
        prompt_path = Path(__file__).parent / "prompts" / "relation_extraction.txt"
        self.prompt_template = prompt_path.read_text()

    def extract(self, message: dict) -> ExtractionResult:
        """Extract triples from a single raw message dict"""
        import time
        start = time.time()

        prompt = self.prompt_template.format(
            source=message.get("source", "unknown"),
            timestamp=message.get("timestamp", ""),
            author=message.get("author", "unknown"),
            content=message.get("content", ""),
            source_id=message.get("id", "")
        )

        try:
            response = self.llm.complete(prompt)
            raw_json = json.loads(response.text)

            triples = []
            for t in raw_json.get("triples", []):
                try:
                    triples.append(Triple(
                        subject=GraphNode(**t["subject"]),
                        relation=t["relation"],
                        object=GraphNode(**t["object"]),
                        timestamp=t.get("timestamp", message["timestamp"]),
                        source_id=message["id"],
                        confidence=t.get("confidence", 1.0),
                        evidence=t.get("evidence")
                    ))
                except Exception as e:
                    logger.warning(f"Skipping malformed triple from {message['id']}: {e}")

            elapsed = (time.time() - start) * 1000
            logger.debug(f"Extracted {len(triples)} triples from {message['id']} in {elapsed:.0f}ms")

            return ExtractionResult(
                triples=triples,
                source_id=message["id"],
                processing_time_ms=elapsed
            )

        except (json.JSONDecodeError, KeyError) as e:
            logger.error(f"Extraction failed for {message.get('id')}: {e}")
            return ExtractionResult(triples=[], source_id=message.get("id", ""), processing_time_ms=0)
