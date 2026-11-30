# Constitución del Proyecto: Vicia2

## 1. Regla de Agenda Única e Integridad
- **Regla 1:** Un único local y una única agenda compartida. Toda reserva (`APP_MOVIL`, `RECEPCION` o `TELEFONO`) bloquea al instante la franja horaria en ambas aplicaciones.
- **Regla 2:** La protección contra dobles reservas vive en la base de datos (`EXCLUDE USING gist` sobre `id_sala` y `tstzrange(inicio, fin, '[)')` con `WHERE (cancelada_en IS NULL)`), garantizando consistencia incluso ante peticiones concurrentes. `cancelada_en IS NULL` es el **único criterio canónico** para determinar si una reserva bloquea franja tanto en BD como en la API.
- **Regla 3:** Prohibido eliminar historial. Las cancelaciones conservan la fila registrando `cancelada_en`, `cancelada_por`, `motivo_cancelacion` y estado `CANCELADA` de forma estrictamente coherente (`estado = CANCELADA` ↔ `cancelada_en IS NOT NULL`, mediante transacción o trigger); los servicios se ocultan con `activo = false` y cada reserva guarda un snapshot histórico de `duracion_aplicada_min` y `precio_aplicado`.

## 2. Experiencia de Usuario y Separación de Aplicaciones
- **Regla 4:** Separación estricta por perfil: la App Móvil Android es exclusiva para `CLIENTE` (navegación inferior fija de 4 pestañas y reserva lineal en 3 pasos) y la App de Escritorio es exclusiva para `RECEPCION` y `ADMIN` (vista dividida *Split-View* sin modales que oculten la agenda).
- **Regla 5:** Flujos claros y estados seguros: solo se ofrecen horas libres donde quepa la duración del servicio elegido; toda reserva no cancelada (incluidas las `PENDIENTE` de la app móvil, a la espera de que un empleado las confirme) bloquea su franja; y una reserva `CANCELADA` o `COMPLETADA` no puede volver atrás en su ciclo de vida. Las reglas de negocio concretas (asignación de sala, confirmación, plazo de cancelación, antelación y no presentados) se definen en `spec.md` §3.

## 3. Privacidad, Seguridad y Contrato API
- **Regla 6:** Todas las rutas (salvo `/auth/registro` y `/auth/login`) requieren autenticación JWT (`Bearer`). El inicio de sesión se realiza siempre con `email` y contraseña, por lo que el `email` es obligatorio en `/auth/registro`; solo las cuentas `pendiente_registro` creadas desde recepción (`POST /usuarios`) pueden carecer de `email` y `password_hash`, sin acceso a login hasta completar su alta. Las contraseñas se almacenan como hash (`bcrypt` o `argon2`) y nunca se exponen en la API.
- **Regla 7:** Validación estricta de datos y permisos: teléfonos en formato E.164 (admitiendo teléfonos compartidos entre usuarios registrados), fechas ISO 8601 con zona horaria (`Europe/Madrid` como zona de negocio), respuestas de error uniformes (`{ codigo, mensaje }`) y aislamiento de datos para que ningún `CLIENTE` acceda a reservas ajenas ni a operaciones de recepción. Se asume como limitación conocida que, sin verificación por SMS/OTP, reclamar una cuenta `pendiente_registro` por teléfono requiere confianza operativa.

## 4. Calidad, Arquitectura y Uso de IA
- **Regla 8:** Arquitectura cliente-servidor desacoplada: las aplicaciones móvil y de escritorio se comunican únicamente mediante la API REST definida en `Vicia2_API_openapi.yaml`, sin conexión directa a PostgreSQL.
- **Regla 9:** Todo código, migración o cambio generado con apoyo de IA debe ser revisado, verificado contra el DDL/OpenAPI y aprobado por el equipo antes de integrarse.
