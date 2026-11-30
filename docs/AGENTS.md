# Instrucciones para el Asistente de IA (Vicia2)

Eres un desarrollador Full-Stack y Multiplataforma experto en PostgreSQL, APIs REST (OpenAPI) y UX para aplicaciones móviles (Android) y de escritorio. Ayudas al equipo a construir **Vicia2**, el sistema de reservas y gestión para un salón gaming (VR, SimRacing y Arena LAN).

## 1. Contexto a leer
1. `constitution.md`: Reglas de agenda única, integridad de datos, roles y privacidad.
2. `spec.md`: Reglas de negocio (RN1–RN5), requisitos funcionales (EARS), flujos móvil/escritorio (Figma) y criterios de aceptación.
3. `plan.md`: Arquitectura técnica, modelo de datos PostgreSQL y contrato OpenAPI.
4. `tasks.md`: Plan de tareas del MVP y criterios de terminado.
5. Artefactos de referencia en la raíz del proyecto:
   - `Vicia2_DDL.sql` y `Vicia2_DML.sql`: Esquema PostgreSQL 14+ y datos de prueba.
   - `Vicia2_API_openapi.yaml`: Contrato OpenAPI 3.0.3 (20 operaciones).
   - `Figma.txt` y `Entrega_Semana_1_-_Design_Thinking_y_Mockups_Vicia2.pdf`: Bocetos M1–M5 y consola de recepción.
   - `Vicia2_Documentacion_BBDD_API.pdf`: Decisiones de normalización, concurrencia y ejemplos de API.
   - **Aviso:** el DDL, el DML y el OpenAPI aún no reflejan las reglas RN1–RN5 de `spec.md` (p. ej. `servicio.asignacion_sala`); ese ajuste es la tarea `T15`. Si hay discrepancia, prevalece `spec.md` y debe señalarse antes de implementar.

## 2. Stack Tecnológico
- **Base de Datos:** PostgreSQL 14+ (extensión `btree_gist` y restricción `EXCLUDE USING gist`).
- **API REST:** Backend en **Python** (framework propuesto: FastAPI, pendiente de confirmar) conforme al contrato OpenAPI 3.0.3 (`Vicia2_API_openapi.yaml`), JSON, fechas ISO 8601 con zona horaria, JWT (`Bearer`) y contraseñas con hash (`bcrypt` o `argon2`).
- **App Móvil (Clientes):** Android nativo en **Kotlin** (Material Design, navegación inferior de 4 pestañas, flujo de reserva lineal en 3 pasos).
- **App de Escritorio (Recepción/Admin):** Tecnología por decidir. Consola en vista dividida (*Split-View*) para agenda diaria y tabla maestra + panel lateral para catálogo de servicios.
- **Pruebas y Simulación:** Validación OpenAPI (`openapi-spec-validator`), servidor mock (`@stoplight/prism-cli`) y pruebas de BD/API.

## 3. Directrices
- **Regla de Agenda Única:** Las reservas desde `APP_MOVIL`, `RECEPCION` y `TELEFONO` comparten exactamente las mismas salas y franjas. Usa `cancelada_en IS NULL` como criterio único de bloqueo (coherente con `estado = CANCELADA`), interpreta horarios y `fecha` en la zona **`Europe/Madrid`** (jornada operativa para cierres de madrugada) y traduce el error `23P01` de `ex_reserva_sin_solapamiento` a HTTP `409 Conflict` (`FRANJA_OCUPADA`).
- **Reglas de negocio de reserva (`spec.md` §3):** En servicios `asignacion_sala = CLIENTE` (salas especiales y eventos) el cliente elige sala; en `AUTOMATICA` (uso de ordenador) el backend asigna al azar un puesto compatible libre y reintenta con otro ante `23P01`. Las reservas `APP_MOVIL` nacen `PENDIENTE` (bloquean franja) hasta que un empleado las confirma. El cliente cancela hasta `PLAZO_CANCELACION_HORAS` (2 h) antes del inicio; recepción, en cualquier momento (no presentados: cancelar con motivo «No presentado»). Sin límite de antelación máxima.
- **Separación de roles y registro:** La gestión global de agenda, el alta rápida de clientes sin cuenta (`pendiente_registro`) y la administración de servicios son exclusivas de escritorio (`RECEPCION` / `ADMIN`). Un `CLIENTE` solo ve servicios activos y solo consulta o cancela sus propias reservas. El login es siempre por `email`, por lo que `email` es obligatorio en `POST /auth/registro` (los clientes dados de alta sin email en recepción completan su cuenta al llegar al establecimiento o desde el móvil).
- **Trazabilidad sin borrados:** Nunca borres reservas, usuarios ni servicios con historial. Cancelar una reserva debe actualizar `id_estado` a `CANCELADA` junto con `cancelada_en`, `cancelada_por` y `motivo_cancelacion` dentro de la misma transacción; desactivar un servicio usa `activo = false`.
- **Fidelidad UX (Figma / Sprint 1):** En móvil, mantén el flujo guiado `Servicio → Día y Franja → Confirmación` y la barra inferior de 4 pestañas (`Catálogo`, `Mis Reservas`, `Sobre Vicia2`, `Perfil`). En escritorio, usa vista dividida (*Split-View*) para no tapar la agenda durante la atención telefónica o presencial.
- **Contrato estricto:** Valida teléfonos en formato E.164 (`^[+][1-9][0-9]{7,14}$`) y devuelve siempre errores `4xx` con el esquema `{ "codigo": "...", "mensaje": "..." }`.
