# Plan de implementación de Vicia2

## Resumen

Construir el MVP como tres clientes/servicios independientes conectados por una única API: **Android en Kotlin**, **escritorio en Python con PySide6** y **backend en Python con FastAPI**, usando PostgreSQL como fuente única de la agenda. El repositorio contiene la documentación, SQL, contrato OpenAPI y diseños, pero todavía no el código de las aplicaciones o del backend.

## Cambios de implementación

1. **Alinear primero el modelo y el contrato**
   - Completar DDL, DML y OpenAPI antes de implementar los clientes: añadir `asignacion_sala` (`CLIENTE`/`AUTOMATICA`) a servicio; permitir que el cliente reserve sin indicar sala en el modo automático; documentar la disponibilidad agregada y añadir el filtro de estado a la agenda.
   - Ampliar los datos de prueba con varios puestos PC individuales y servicios de ambos modos. Mantener la FK sala-servicio, las reservas históricas con duración y precio aplicados, y la exclusión GiST que impide solapamientos por recurso.
   - Asegurar la coherencia de cancelación (`CANCELADA` junto con `cancelada_en`) mediante la transacción del backend —o un trigger si también se requiere protección frente a escrituras SQL externas—. Conservar `cancelada_en IS NULL` como criterio único para bloquear una franja.

2. **Implementar backend y API**
   - Usar FastAPI, Pydantic, SQLAlchemy 2 y Alembic; mantener `Vicia2_API_openapi.yaml` como contrato, actualizado antes de implementar operaciones.
   - Implementar autenticación JWT, hash de contraseñas, permisos por rol, registro y completado de cuentas pendientes, perfil, catálogo, disponibilidad y ciclo completo de reservas.
   - Aplicar las reglas de sala y negocio en el servidor: la app móvil crea reservas `PENDIENTE`; recepción crea `CONFIRMADA`; los puestos automáticos se asignan entre recursos compatibles y disponibles; el conflicto concurrente `23P01` se traduce a `409 FRANJA_OCUPADA`.
   - Calcular franjas y jornadas operativas en `Europe/Madrid`, incluidos cierres de madrugada y cambios horarios. Aplicar el límite configurable de cancelación del cliente, por defecto dos horas.
   - Devolver errores uniformes `{ codigo, mensaje }`, ocultar los datos de reservas ajenas y no exponer a clientes información administrativa innecesaria, como el origen de la reserva que ocupa una franja.

3. **Construir las aplicaciones**
   - **Android:** Kotlin nativo con Jetpack Compose y Material 3. Implementar registro/login, catálogo, reserva en tres pasos, Mis Reservas, perfil e información del negocio. Guardar el token de forma segura; ante conflicto de disponibilidad, actualizar las franjas y permitir elegir otra.
   - **Escritorio:** PySide6, con login de personal y las dos vistas del diseño: agenda en *split view* con búsqueda, filtros, confirmación, alta de clientes y reservas; y catálogo con creación, edición, asignación de recursos y activación/desactivación. Consumir la API exclusivamente; nunca conectar el escritorio directamente a PostgreSQL.
   - Refinar los diseños con estados de carga, error y vacío; mostrar claramente que las reservas móviles esperan confirmación; y hacer visibles el recurso asignado y el margen de cancelación cuando correspondan. Mantener los diseños actuales como base del MVP.

4. **Validación y entrega**
   - **Backend:** añadir pruebas unitarias para reglas de negocio y validación; pruebas de integración de API/BD para autenticación, permisos, cuentas pendientes, horarios nocturnos y DST, compatibilidad de recursos, transiciones y cancelaciones. Verificar el formato de errores y el contrato OpenAPI.
   - **Concurrencia:** probar solicitudes simultáneas sobre una misma franja, incluyendo dos reservas para el último puesto automático libre, y comprobar el `409 FRANJA_OCUPADA`.
   - **App móvil:** añadir pruebas unitarias de presentación/estado y validación; pruebas de integración de repositorios y navegación; cubrir login/registro, catálogo, reserva, disponibilidad, cancelación y sesión expirada. Automatizar los flujos M1–M5 principales.
   - **App de escritorio:** añadir pruebas unitarias de validación y estado de agenda/formularios; pruebas de integración del cliente API; cubrir login, búsqueda y filtros, alta de clientes, reserva, confirmación, cancelación y gestión de servicios.
   - **Integración entre componentes:** ejecutar flujos de extremo a extremo donde una reserva móvil aparezca en escritorio y una reserva de recepción bloquee la disponibilidad móvil; verificar también los conflictos concurrentes y permisos por rol.
   - Incorporar los comandos de pruebas de cada componente a la documentación y ejecutarlos en CI al abrir o actualizar cambios. Documentar configuración de base de datos, secretos, URL de API y arranque local; preparar APK Android y distribución de escritorio/backend para el entorno acordado.

## Supuestos y decisiones

- **Kotlin** queda como recomendación para Android porque coincide con la documentación del proyecto y su stack nativo previsto; Java es viable si fuera un requisito académico, pero no se toma como predeterminado.
- **PySide6** es la opción de escritorio elegida para respetar la propuesta de Python y el mockup de consola. La interfaz se mantiene desacoplada detrás de la API.
- Se asume una sede y un backend accesible desde los dispositivos de la red local; la agenda de producción debe residir en un equipo o servidor siempre disponible. Para despliegue real, servir la API por HTTPS.
- El MVP conserva la limitación documentada de completar una cuenta pendiente con el teléfono sin OTP. Se recomienda añadir verificación telefónica antes de un despliegue público; no se incluye en el MVP descrito.
- El horario semanal fijo por sala es suficiente para el MVP. Festivos, cierres excepcionales y calendarios especiales quedan para una ampliación del modelo.
- La información de «Sobre Vicia2» puede ser contenido local de la app en esta primera versión; no se añade un endpoint de administración de datos del negocio.
