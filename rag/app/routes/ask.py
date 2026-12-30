"""FastAPI /ask route handler for ChronoGraph Temporal RAG API."""

from fastapi import APIRouter, HTTPException

from app.rag.cypher_generator import generate_cypher
from app.retrieval.neo4j_retriever import Neo4jRetriever
from app.schemas import AskRequest, AskResponse, Subgraph

router = APIRouter(tags=["ask"])


@router.post("/ask", response_model=AskResponse)
def ask_question(payload: AskRequest) -> AskResponse:
    """Handle a forensic question through Query Understanding, Cypher, and retrieval."""
    try:
        generated = generate_cypher(payload.question)
        retriever = Neo4jRetriever()
        retrieval = retriever.retrieve(generated)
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
        f"Retrieved {len(retrieval.records)} graph event(s) from {retrieval.source} "
        "using read-only Cypher; chronological sorting and GPT-4o cited synthesis "
        "will complete in upcoming Week 3 steps."
    )

    return AskResponse(
        answer=answer,
        citations=[],
        subgraph=Subgraph(),
        session_id=payload.session_id,
        cypher_used=retrieval.cypher_used,
        understanding=understanding,
    )
