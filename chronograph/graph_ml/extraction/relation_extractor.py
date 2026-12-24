import json
import time
from datetime import datetime
from pathlib import Path
from typing import Optional

from llama_index.llms.ollama import Ollama
from loguru import logger
from pydantic import BaseModel

from config.settings import get_settings


# ── Output Schemas ─────────────────────────────────────────────────────────────
class GraphNode(BaseModel):
    name: str
    type: str    # Person | Technology | Platform | Decision | Event | Team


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
        settings = get_settings()
        self.llm = Ollama(
            model=settings.ollama_model,
            base_url=settings.ollama_base_url,
            request_timeout=120.0,
            json_mode=True,     # enforce JSON output
        )
        # Load the prompt template with explicit UTF-8 for cross-platform safety
        prompt_path = Path(__file__).parent / "prompts" / "relation_extraction.txt"
        self.prompt_template = prompt_path.read_text(encoding="utf-8")

    def extract(self, message: dict) -> ExtractionResult:
        """Extract triples from a single raw message dict."""
        start = time.time()
        message_id = str(message.get("id", ""))
        fallback_timestamp = message.get("timestamp")

        prompt = self.prompt_template.format(
            source=message.get("source", "unknown"),
            timestamp=fallback_timestamp or "",
            author=message.get("author", "unknown"),
            content=message.get("content", ""),
            source_id=message_id,
        )

        try:
            response = self.llm.complete(prompt)
            raw_json = json.loads(response.text)
            if not isinstance(raw_json, dict):
                raise ValueError(f"Expected JSON object, got {type(raw_json).__name__}")
        except Exception as e:
            elapsed = (time.time() - start) * 1000
            logger.error(f"Extraction failed for {message_id}: {e}")
            return ExtractionResult(triples=[], source_id=message_id, processing_time_ms=elapsed)

        triples: list[Triple] = []
        raw_triples = raw_json.get("triples", [])
        if not isinstance(raw_triples, list):
            raw_triples = []

        for t in raw_triples:
            if not isinstance(t, dict):
                continue
            try:
                confidence = t.get("confidence")
                triples.append(Triple(
                    subject=GraphNode(**t["subject"]),
                    relation=t["relation"],
                    object=GraphNode(**t["object"]),
                    timestamp=t.get("timestamp") or fallback_timestamp,
                    source_id=message_id,
                    confidence=1.0 if confidence is None else confidence,
                    evidence=t.get("evidence"),
                ))
            except Exception as e:
                logger.warning(f"Skipping malformed triple from {message_id}: {e}")

        elapsed = (time.time() - start) * 1000
        logger.debug(f"Extracted {len(triples)} triples from {message_id} in {elapsed:.0f}ms")

        return ExtractionResult(
            triples=triples,
            source_id=message_id,
            processing_time_ms=elapsed,
        )
