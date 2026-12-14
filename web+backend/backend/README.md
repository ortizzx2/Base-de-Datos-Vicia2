# Backend Vicia2

API FastAPI para PostgreSQL 14+. Ejecuta primero `Vicia2_DDL.sql` y `Vicia2_DML.sql` desde la raíz.

```powershell
cd backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e .
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 3000
```

La documentación OpenAPI queda disponible en `http://localhost:3000/docs`; las rutas se publican bajo `/api/v1`.

Para asignar una contraseña local al personal de demostración, ejecuta `py -m app.seed_staff` desde `backend` y usa después `recepcion@example.invalid` o la cuenta ADMIN correspondiente. No se incluyen contraseñas predeterminadas en el repositorio.

## Pruebas

Las pruebas unitarias no requieren PostgreSQL. Las de API y restricciones SQL usan una base aislada cuyo nombre debe terminar en `_test`; crea y carga `vicia2_test` antes de ejecutarlas:

```powershell
createdb vicia2_test
psql -d vicia2_test -f ..\Vicia2_DDL.sql
psql -d vicia2_test -f ..\Vicia2_DML.sql
pip install -e ".[test]"
$env:VICIA2_TEST_DATABASE_URL = "postgresql+psycopg://postgres:postgres@localhost:5432/vicia2_test"
pytest
```

Sin `VICIA2_TEST_DATABASE_URL`, las pruebas que necesitan PostgreSQL se marcan como omitidas. La suite no inicializa ni borra bases de datos; prepara el esquema con los comandos anteriores.
