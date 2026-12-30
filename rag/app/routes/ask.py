"""FastAPI /ask route handler for ChronoGraph Temporal RAG API."""

from fastapi import APIRouter, HTTPException

from app.rag.cypher_generator import generate_cypher
from app.retrieval.subgraph_retriever import SubgraphRetriever
from app.schemas import AskRequest, AskResponse

router = APIRouter(tags=["ask"])


@router.post("/ask", response_model=AskResponse)
def ask_question(payload: AskRequest) -> AskResponse:
    """Handle a forensic question through Query Understanding, Cypher, and Subgraph retrieval."""
    try:
        generated = generate_cypher(payload.question)
        output = SubgraphRetriever().retrieve_subgraph(generated)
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
        f"Retrieved {len(output.retrieval.records)} graph event(s) "
        f"({len(output.subgraph.nodes)} nodes, {len(output.subgraph.edges)} edges) "
        f"from {output.retrieval.source}; chronological sorting and GPT-4o cited "
        "synthesis will complete in upcoming Week 3 steps."
    )

    return AskResponse(
        answer=answer,
        citations=[],
        subgraph=output.subgraph,
        session_id=payload.session_id,
        cypher_used=output.retrieval.cypher_used,
        understanding=understanding,
    )
