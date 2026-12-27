"""FastAPI /ask route handler for ChronoGraph Temporal RAG API."""

from fastapi import APIRouter, HTTPException

from app.rag.cypher_generator import generate_cypher
from app.schemas import AskRequest, AskResponse, Subgraph

router = APIRouter(tags=["ask"])


@router.post("/ask", response_model=AskResponse)
def ask_question(payload: AskRequest) -> AskResponse:
    """Handle a forensic question and return a structured Temporal RAG response.

    Week 2 scope: runs Query Understanding (entities, time range, intent) and
    Text-to-Cypher generation. Live Neo4j retrieval and GPT-4o narrative
    synthesis will be connected in Week 3.
    """
    try:
        generated = generate_cypher(payload.question)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Failed to process forensic question.",
        ) from exc

    understanding = generated.understanding
    entities_text = (
        ", ".join(understanding.entities) if understanding.entities else "none"
    )
    answer = (
        f"Query understood (intent={understanding.intent}, entities={entities_text}). "
        "Generated read-only Cypher query; live Neo4j retrieval and GPT-4o "
        "answer synthesis will run once Week 3 retrieval is connected."
    )

    return AskResponse(
        answer=answer,
        citations=[],
        subgraph=Subgraph(),
        session_id=payload.session_id,
        cypher_used=generated.cypher,
        understanding=understanding,
    )
