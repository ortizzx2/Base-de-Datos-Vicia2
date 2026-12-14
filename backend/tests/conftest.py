import os
import sys
from pathlib import Path

import pytest

TEST_DATABASE_URL = os.getenv("VICIA2_TEST_DATABASE_URL")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
if TEST_DATABASE_URL:
    os.environ["DATABASE_URL"] = TEST_DATABASE_URL


@pytest.fixture(scope="session")
def test_engine():
    if not TEST_DATABASE_URL:
        pytest.skip("Define VICIA2_TEST_DATABASE_URL con una base PostgreSQL exclusiva de pruebas")
    from sqlalchemy import create_engine, text

    engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
    with engine.connect() as connection:
        database_name = connection.execute(text("SELECT current_database()")).scalar_one()
    if not database_name.endswith("_test"):
        engine.dispose()
        pytest.fail("Por seguridad, VICIA2_TEST_DATABASE_URL debe apuntar a una base cuyo nombre termine en _test")
    required = {"usuario", "servicio", "sala", "reserva", "servicio_sala"}
    with engine.connect() as connection:
        found = set(connection.execute(text("SELECT table_name FROM information_schema.tables WHERE table_schema='public'")).scalars())
    if not required <= found:
        engine.dispose()
        pytest.fail("Carga Vicia2_DDL.sql y Vicia2_DML.sql en la base de pruebas antes de ejecutar la suite")
    yield engine
    engine.dispose()


@pytest.fixture
def api_client(test_engine):
    from fastapi.testclient import TestClient
    from sqlalchemy.orm import Session

    from app.db import get_db
    from app.main import app

    def override_db():
        with Session(test_engine) as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.pop(get_db, None)
