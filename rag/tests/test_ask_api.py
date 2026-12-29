"""Integration-style API tests for Day 14 FastAPI /ask endpoint."""

from fastapi.testclient import TestClient

from app.retrieval.cypher_prototypes import is_read_only_cypher
from app.routes import ask as ask_route
from main import app

client = TestClient(app)


def test_ask_endpoint_handles_who_question_and_returns_contract_shape() -> None:
    """POST /ask matches the Week 2 example and shared response contract."""
    response = client.post(
        "/ask",
        json={
            "question": "Who supported the GCP migration in 2023?",
            "session_id": "sess-week2",
        },
    )
    assert response.status_code == 200
    body = response.json()

    assert body["session_id"] == "sess-week2"
    assert isinstance(body["answer"], str) and body["answer"]
    assert isinstance(body["citations"], list)
    assert isinstance(body["subgraph"]["nodes"], list)
    assert isinstance(body["subgraph"]["edges"], list)

    assert body["understanding"] == {
        "entities": ["GCP"],
        "time_range": {"start": "2023-01-01", "end": "2023-12-31"},
        "intent": "who",
    }
    assert body["cypher_used"] is not None
    assert is_read_only_cypher(body["cypher_used"])


def test_ask_endpoint_handles_why_and_what_questions() -> None:
    """POST /ask accurately classifies why and what sample questions."""
    why_resp = client.post(
        "/ask",
        json={"question": "Why did we migrate from AWS to GCP in 2023?"},
    )
    assert why_resp.status_code == 200
    why_data = why_resp.json()
    assert why_data["understanding"]["entities"] == ["AWS", "GCP"]
    assert why_data["understanding"]["intent"] == "why"
    assert is_read_only_cypher(why_data["cypher_used"])

    what_resp = client.post(
        "/ask",
        json={"question": "What commits implemented INFRA-204 in Q1 2023?"},
    )
    assert what_resp.status_code == 200
    what_data = what_resp.json()
    assert "INFRA-204" in what_data["understanding"]["entities"]
    assert what_data["understanding"]["time_range"] == {
        "start": "2023-01-01",
        "end": "2023-03-31",
    }
    assert what_data["understanding"]["intent"] == "what"


def test_ask_endpoint_rejects_blank_or_missing_question() -> None:
    """Blank or missing question payloads return HTTP 422 validation errors."""
    blank_resp = client.post("/ask", json={"question": "   "})
    assert blank_resp.status_code == 422

    missing_resp = client.post("/ask", json={"session_id": "only-session"})
    assert missing_resp.status_code == 422


def test_ask_endpoint_returns_clean_500_on_internal_failure(monkeypatch) -> None:
    """Unexpected internal errors return HTTP 500 without leaking raw tracebacks."""

    def _boom(_question: str):
        raise RuntimeError("secret-internal-failure")

    monkeypatch.setattr(ask_route, "generate_cypher", _boom)
    resp = client.post("/ask", json={"question": "Who supported GCP?"})
    assert resp.status_code == 500
    assert resp.json() == {"detail": "Failed to process forensic question."}


def test_ask_endpoint_allows_frontend_cors_preflight() -> None:
    """CORS middleware allows requests from the local Next.js frontend."""
    resp = client.options(
        "/ask",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:3000"
