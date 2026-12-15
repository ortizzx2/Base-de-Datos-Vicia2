# Aplicación de Escritorio Vicia2 (PySide6)

Consola de recepción y administración para **Salón Gaming Vicia2**, conectada exclusivamente a la API REST FastAPI (`http://localhost:3000/api/v1`).

## Ejecución local

```powershell
cd desktop
.\.venv\Scripts\python.exe -m app.main
```

Variable de entorno opcional:
- `VICIA2_API_URL` (por defecto: `http://localhost:3000/api/v1`)
