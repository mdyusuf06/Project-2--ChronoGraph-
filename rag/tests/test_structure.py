"""Tests verifying Day 3 modular backend structure and health endpoint."""

import importlib

from fastapi.testclient import TestClient

from main import app


def test_backend_packages_are_importable() -> None:
    """All core backend packages should import without errors."""
    modules = [
        "app",
        "app.config",
        "app.database",
        "app.routes",
        "app.routes.health",
        "app.rag",
        "app.prompts",
        "app.retrieval",
        "app.utils",
    ]
    for module_name in modules:
        imported = importlib.import_module(module_name)
        assert imported is not None


def test_health_endpoint_returns_ok() -> None:
    """GET /health should continue returning HTTP 200 and status ok."""
    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
