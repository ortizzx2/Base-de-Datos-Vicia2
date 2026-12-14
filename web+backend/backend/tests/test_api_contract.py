from fastapi.testclient import TestClient

from app.main import app


def test_health_endpoint_is_available_without_database():
    response = TestClient(app).get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_protected_endpoint_returns_uniform_401_without_token():
    response = TestClient(app).get("/api/v1/servicios")
    assert response.status_code == 401
    assert set(response.json()) == {"codigo", "mensaje"}
    assert response.json()["codigo"] == "NO_AUTORIZADO"


def test_generated_openapi_declares_bearer_authentication():
    spec = app.openapi()
    assert spec["components"]["securitySchemes"]["HTTPBearer"]["scheme"] == "bearer"
    assert spec["paths"]["/api/v1/servicios"]["get"]["security"] == [{"HTTPBearer": []}]


def test_invalid_phone_uses_uniform_client_error_shape():
    response = TestClient(app).post("/api/v1/auth/registro", json={
        "nombre": "Inválido", "telefono": "123", "email": "invalid-phone@example.invalid", "password": "ClavePrueba123"
    })
    assert response.status_code == 400
    assert set(response.json()) == {"codigo", "mensaje"}
    assert response.json()["codigo"] == "DATOS_INVALIDOS"
