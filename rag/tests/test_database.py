"""Unit tests for Day 7 Neo4j connectivity and /health/db diagnostics."""

from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.config import Settings
from app.database import Neo4jClient, Neo4jConnectionError
from app.routes import health as health_route
from main import app


def test_verify_connectivity_succeeds_with_mock_driver() -> None:
    """verify_connectivity() returns connected=True when driver succeeds."""
    mock_driver = MagicMock()
    mock_driver.verify_connectivity.return_value = None

    settings = Settings(_env_file=None, NEO4J_URI="bolt://localhost:7687")
    client = Neo4jClient(settings=settings, driver=mock_driver)

    status = client.verify_connectivity()
    assert status["connected"] is True
    assert status["uri"] == "bolt://localhost:7687"
    assert status["detail"] == "Connected"
    mock_driver.verify_connectivity.assert_called_once()


def test_verify_connectivity_handles_os_error_gracefully() -> None:
    """verify_connectivity() returns connected=False if Neo4j is unreachable."""
    mock_driver = MagicMock()
    mock_driver.verify_connectivity.side_effect = OSError("Connection refused")

    settings = Settings(_env_file=None, NEO4J_URI="bolt://localhost:7687")
    client = Neo4jClient(settings=settings, driver=mock_driver)

    status = client.verify_connectivity()
    assert status["connected"] is False
    assert "Connection refused" in status["detail"]


def test_execute_read_returns_record_dicts_with_mock_session() -> None:
    """execute_read() runs inside a read transaction and returns dict rows."""
    mock_record = MagicMock()
    mock_record.data.return_value = {"person_name": "Alice", "technology_name": "GCP"}

    mock_tx = MagicMock()
    mock_tx.run.return_value = [mock_record]

    mock_session = MagicMock()
    mock_session.execute_read.side_effect = lambda fn: fn(mock_tx)

    mock_driver = MagicMock()
    mock_driver.session.return_value.__enter__.return_value = mock_session

    settings = Settings(_env_file=None, NEO4J_DATABASE="neo4j")
    client = Neo4jClient(settings=settings, driver=mock_driver)

    rows = client.execute_read(
        "MATCH (p:Person)-[:ADVOCATED_FOR]->(t:Technology) RETURN p.name AS person_name, t.name AS technology_name LIMIT $limit",
        {"limit": 5},
    )
    assert rows == [{"person_name": "Alice", "technology_name": "GCP"}]
    mock_session.execute_read.assert_called_once()


def test_execute_read_wraps_os_error_as_connection_error() -> None:
    """Driver errors during execute_read() raise Neo4jConnectionError."""
    mock_driver = MagicMock()
    mock_driver.session.side_effect = OSError("Socket closed")

    settings = Settings(_env_file=None)
    client = Neo4jClient(settings=settings, driver=mock_driver)

    try:
        client.execute_read("MATCH (n) RETURN n LIMIT 1")
    except Neo4jConnectionError as exc:
        assert "Socket closed" in str(exc)
    else:
        raise AssertionError("Expected Neo4jConnectionError was not raised")


def test_context_manager_closes_driver_on_exit() -> None:
    """Using Neo4jClient in a with-block closes the driver cleanly."""
    mock_driver = MagicMock()
    settings = Settings(_env_file=None)

    with Neo4jClient(settings=settings, driver=mock_driver) as client:
        assert client.is_open is True

    mock_driver.close.assert_called_once()
    assert client.is_open is False


def test_health_db_endpoint_reports_connected_and_degraded(monkeypatch) -> None:
    """GET /health/db should report ok when Neo4j is up and degraded when offline."""
    client_up = MagicMock()
    client_up.verify_connectivity.return_value = {
        "connected": True,
        "uri": "bolt://localhost:7687",
        "detail": "Connected",
    }
    monkeypatch.setattr(health_route, "get_neo4j_client", lambda: client_up)

    test_client = TestClient(app)
    res_up = test_client.get("/health/db")
    assert res_up.status_code == 200
    assert res_up.json()["status"] == "ok"
    assert res_up.json()["neo4j"]["connected"] is True
    client_up.close.assert_called_once()

    client_down = MagicMock()
    client_down.verify_connectivity.return_value = {
        "connected": False,
        "uri": "bolt://localhost:7687",
        "detail": "Neo4j credentials not configured",
    }
    monkeypatch.setattr(health_route, "get_neo4j_client", lambda: client_down)

    res_down = test_client.get("/health/db")
    assert res_down.status_code == 200
    assert res_down.json()["status"] == "degraded"
    assert res_down.json()["neo4j"]["connected"] is False
    client_down.close.assert_called_once()
