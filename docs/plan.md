# Propuesta Técnica: Vicia2

## 1. Tecnologías
- **Base de Datos:** PostgreSQL 14+ (`Vicia2_DDL.sql` y `Vicia2_DML.sql`), aprovechando la extensión `btree_gist` y tipos `tstzrange` / `timestamptz`.
- **API Backend:** **Python** (framework propuesto: FastAPI, pendiente de confirmar), conforme a OpenAPI 3.0.3 (`Vicia2_API_openapi.yaml`), formato JSON, fechas ISO 8601 con zona horaria, autenticación JWT (`Bearer`) y hashing seguro (`bcrypt` / `argon2`). URL base de referencia: `http://localhost:3000/api/v1` (si se cambia el puerto del servidor, actualizar `servers` en el OpenAPI).
- **App Móvil (Cliente):** Aplicación Android nativa en **Kotlin** (Material Design, barra inferior de 4 pestañas, cliente HTTP REST con JWT).
- **App de Escritorio (Recepción/Admin):** Tecnología **por decidir** (candidatas: Compose Multiplatform Desktop en Kotlin, para compartir modelos con Android, o PySide6 en Python, para compartir lenguaje con el backend). Diseño en vista dividida (*Split-View*) para la agenda y maestro-detalle para el catálogo, conectada a la misma API REST.
- **Diseño y Prototipado:** Figma (`Figma.txt`, bocetos M1–M5 para móvil y consolas de escritorio).

## 2. Componentes Clave
1. **Autenticación y Cuentas Pendientes:**
   - Registro cliente (`POST /auth/registro`) con `email` obligatorio y login JWT (`POST /auth/login`) exclusivamente mediante `email` + `password`.
   - Alta rápida en recepción sin contraseña y con `email` opcional (`POST /usuarios`), quedando con `pendiente_registro = true` (calculado dinámicamente como rol `CLIENTE` y `password_hash IS NULL`). Estos usuarios pueden tener reservas pero no iniciar sesión ni acceder con cuenta a los equipos hasta completar su alta en `/auth/registro`.
   - Regla de vinculación por teléfono al registrarse: busca cuentas pendientes (`rol = CLIENTE` y `password_hash IS NULL`) con ese `telefono_e164`. Si hay **1**, la completa (permitiendo conservar o actualizar su `email` sin colisionar consigo misma si recepción ya lo anotó, y verificando unicidad frente al resto de usuarios); si hay **0** (aunque exista otra cuenta ya registrada que comparta el teléfono) o **>1**, crea una cuenta nueva (recomendado reforzar en BD con índice único parcial para pendientes). *Limitación documentada:* sin verificación SMS/OTP, un tercero que conozca el teléfono pendiente podría reclamar esa cuenta.
2. **Catálogo y Compatibilidad Sala-Servicio:**
   - Gestión de `zona`, `sala` (`hora_apertura`, `hora_cierre`, soportando cierres de madrugada) y `servicio` junto a la tabla puente `servicio_sala`. Cada `sala` es un **recurso reservable**: una sala especial o de eventos, o un puesto PC individual.
   - Modo de asignación por servicio (`asignacion_sala`, RN1 de `spec.md`): `CLIENTE` para salas especiales y eventos, `AUTOMATICA` para el uso de ordenador.
   - Activación/desactivación lógica (`PATCH /servicios/{id}/activo`) sin pérdida de historial.
3. **Motor de Disponibilidad Compartida:**
   - `GET /servicios/{id}/disponibilidad?fecha=YYYY-MM-DD` interpreta `fecha` y los campos `time` de `sala` en la zona horaria oficial **`Europe/Madrid`**.
   - **Jornada operativa:** cuando `hora_cierre < hora_apertura` (p. ej. `10:00` a `02:00`), la jornada de `fecha` se extiende desde `fecha hora_apertura` hasta `(fecha + 1 día) hora_cierre`. Las franjas se generan cada 30 minutos en hora civil local de `Europe/Madrid` (respetando transiciones DST al convertir cada `inicio` y `fin` a `timestamptz`) mientras `inicio + duracion_min <= cierre`, y evalúan solapamientos estrictamente contra reservas con `cancelada_en IS NULL` (incluidas las `PENDIENTE`).
   - **Salida según modo:** en servicios `CLIENTE`, franjas desglosadas por sala; en servicios `AUTOMATICA`, el `CLIENTE` recibe franjas agregadas (libre si al menos un puesto compatible está libre), mientras que recepción puede consultar el desglose por puesto.
4. **Gestor Transaccional de Reservas:**
   - `POST /reservas`: verifica servicio activo y resuelve la sala según `asignacion_sala`:
     - `CLIENTE`: `id_sala` obligatorio (`400 SALA_REQUERIDA` si falta) y par `(id_sala, id_servicio)` válido.
     - `AUTOMATICA`: un `CLIENTE` no puede indicar sala (`400 SALA_NO_SELECCIONABLE`); el backend obtiene los puestos compatibles libres en `[inicio, fin)`, los baraja al azar e intenta el `INSERT` con el primero; si recibe `23P01` por una reserva concurrente, reintenta con el siguiente y solo devuelve `409 FRANJA_OCUPADA` si no queda ninguno. `RECEPCION`/`ADMIN` pueden fijar un puesto concreto.
     - Comprueba `inicio > now()` (sin límite de antelación máxima) y que el intervalo quepa en la jornada operativa en `Europe/Madrid`; calcula `fin = inicio + duracion_min`, copia `duracion_aplicada_min` y `precio_aplicado`, asigna `codigo_ref`, fija origen (`APP_MOVIL` → `PENDIENTE`; `RECEPCION`/`TELEFONO` → `CONFIRMADA`) y captura el error PostgreSQL `23P01` (`WHERE cancelada_en IS NULL`) como HTTP `409 Conflict` (`FRANJA_OCUPADA`).
   - `PATCH /reservas/{id}/cancelar`: un `CLIENTE` solo cancela sus reservas y solo si `now() <= inicio - PLAZO_CANCELACION_HORAS` (por defecto 2 h; si no, `409 PLAZO_CANCELACION_VENCIDO`); `RECEPCION`/`ADMIN` pueden cancelar en cualquier momento mientras no esté `COMPLETADA` (p. ej. motivo «No presentado»). En una única transacción (o garantizado por trigger) asigna estado `CANCELADA`, `cancelada_en`, `cancelada_por` y `motivo_cancelacion`, liberando la franja al instante bajo el criterio único `cancelada_en IS NULL`.
   - `PATCH /reservas/{id}/estado`: transiciones controladas en recepción (`PENDIENTE` → `CONFIRMADA` por confirmación de un empleado → `COMPLETADA` tras la sesión).
   - `GET /reservas?fecha=YYYY-MM-DD`: filtra la agenda diaria usando la misma jornada operativa de `Europe/Madrid`, con filtros por sala y estado para localizar las solicitudes `PENDIENTE`.
5. **App Móvil Android en Kotlin (`M1`–`M5`):**
   - `M1` Login y Alta, `M2` Catálogo de Servicios, `M3` Selector de Día y Franja (con selector de sala solo en servicios `CLIENTE`), `M4` Mis Reservas (con estado `PENDIENTE`/`CONFIRMADA`) y Perfil, `M5` Confirmación («Solicitud registrada · pendiente de confirmación») y Sobre el Negocio.
6. **App de Escritorio (`Recepción`):**
   - Vista 1: Agenda Diaria Única en *Split-View* (filtros por fecha/sala/búsqueda, reservas `PENDIENTE` destacadas + panel derecho de alta telefónica/presencial, confirmación, cambio de estado o cancelación).
   - Vista 2: Gestión de Servicios (tabla maestra + panel lateral para crear, editar —incluido el modo de asignación de sala— y activar/desactivar).

## 3. Modelo de Datos (`Vicia2_DDL.sql`)
- `rol`: `id_rol`, `nombre` (`CLIENTE`, `RECEPCION`, `ADMIN`).
- `usuario`: `id_usuario`, `id_rol`, `nombre`, `email` (opcional, índice único case-insensitive `uq_usuario_email_ci`), `telefono_e164` (CHECK E.164, no único), `password_hash` (nullable), `avatar_url`, `activo`, `fecha_alta`.
- `zona`: `id_zona`, `nombre`.
- `sala`: `id_sala`, `nombre`, `hora_apertura`, `hora_cierre` (`hora_apertura <> hora_cierre`). Representa un recurso reservable (sala especial/evento o puesto PC individual).
- `servicio`: `id_servicio`, `id_zona`, `nombre` (`UNIQUE (id_zona, nombre)`), `descripcion`, `duracion_min`, `precio_orientativo`, `activo` y `asignacion_sala` (`CLIENTE` | `AUTOMATICA`, *pendiente de añadir al DDL, ver T15*).
- `servicio_sala`: PK compuesta (`id_sala`, `id_servicio`).
- `estado_reserva`: `id_estado`, `nombre` (`PENDIENTE`, `CONFIRMADA`, `CANCELADA`, `COMPLETADA`).
- `origen_reserva`: `id_origen`, `nombre` (`APP_MOVIL`, `RECEPCION`, `TELEFONO`).
- `reserva`: `id_reserva`, `codigo_ref`, `id_usuario`, FK compuesta `(id_sala, id_servicio)` hacia `servicio_sala`, `id_estado`, `id_origen`, `inicio`, `fin`, `duracion_aplicada_min`, `precio_aplicado`, `fecha_creacion`, `cancelada_en`, `cancelada_por`, `motivo_cancelacion` y restricción `ex_reserva_sin_solapamiento` (`EXCLUDE USING gist`).

## 4. Pruebas y Validación
- **Base de Datos:** Ejecución limpia de `Vicia2_DDL.sql` y repetibilidad de `Vicia2_DML.sql`; pruebas de integridad (`23P01`, `23503`, `23514`, `23505`) y concurrencia simultánea sobre la misma franja.
- **Contrato OpenAPI:** Validación de `Vicia2_API_openapi.yaml` con `openapi-spec-validator` y simulación contra `@stoplight/prism-cli`.
- **Integración Backend y Clientes:** Tests automatizados de endpoints reales (JWT, roles, cálculo de franjas, asignación aleatoria de puestos con reintento ante concurrencia, plazo de cancelación, confirmación de reservas `PENDIENTE`, transacciones de cancelación) y verificación E2E de bloqueo cruzado entre App Móvil y App de Escritorio.

## 5. Entorno Local y Simulación
- Inicialización de PostgreSQL:
  ```bash
  createdb vicia2
  psql -d vicia2 -f Vicia2_DDL.sql
  psql -d vicia2 -f Vicia2_DML.sql
  ```
- Nota sobre datos semilla: en `Vicia2_DML.sql` los `password_hash` están en `NULL`; el backend o un script de seed debe generar hashes válidos antes de probar `/auth/login` (ver T16).
- Configuración del backend: además de la conexión a BD y el secreto JWT, el parámetro `PLAZO_CANCELACION_HORAS` (por defecto `2`) define el plazo de cancelación del cliente (RN3).
- Servidor simulado OpenAPI:
  ```bash
  npx @stoplight/prism-cli mock Vicia2_API_openapi.yaml -p 4010
  ```
  *(Prism sirve las rutas sin el prefijo `/api/v1` definido en `servers`).*
