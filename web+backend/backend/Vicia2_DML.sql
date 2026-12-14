-- Vicia2: datos ficticios de prueba
-- Dialecto: PostgreSQL 14+
-- Ejecutar Vicia2_DDL.sql antes que este archivo.
-- Los usuarios de ejemplo no contienen credenciales validas; guardar hashes
-- generados por la aplicacion antes de probar el inicio de sesion.

BEGIN;

INSERT INTO rol (id_rol, nombre) VALUES
    (1, 'CLIENTE'),
    (2, 'RECEPCION'),
    (3, 'ADMIN')
ON CONFLICT DO NOTHING;

INSERT INTO usuario
    (id_usuario, id_rol, nombre, email, telefono_e164, password_hash, avatar_url, activo, fecha_alta)
VALUES
    (1, 1, 'Alicia Demo', 'alicia@example.invalid', '+999000000001', NULL, NULL, true, TIMESTAMPTZ '2026-11-01 10:00:00+01'),
    (2, 1, 'Bruno Demo', NULL, '+999000000002', NULL, NULL, true, TIMESTAMPTZ '2026-11-15 12:00:00+01'),
    (3, 2, 'Recepcion Demo', 'recepcion@example.invalid', '+999000000003', NULL, NULL, true, TIMESTAMPTZ '2026-10-01 09:00:00+02'),
    (4, 3, 'Admin Demo', 'admin@example.invalid', '+999000000004', NULL, NULL, true, TIMESTAMPTZ '2026-10-01 09:00:00+02')
ON CONFLICT DO NOTHING;

INSERT INTO zona (id_zona, nombre) VALUES
    (1, 'Zona PC'),
    (2, 'Zona Consolas'),
    (3, 'Zona VIP')
ON CONFLICT DO NOTHING;

INSERT INTO sala (id_sala, nombre, hora_apertura, hora_cierre) VALUES
    (1, 'Sala PC 1', TIME '10:00', TIME '02:00'),
    (2, 'Sala PC 2', TIME '10:00', TIME '02:00'),
    (3, 'Sala PC 3', TIME '10:00', TIME '02:00'),
    (4, 'Sala Consolas 1', TIME '10:00', TIME '02:00'),
    (5, 'Sala VIP', TIME '12:00', TIME '01:00')
ON CONFLICT DO NOTHING;

INSERT INTO servicio
    (id_servicio, id_zona, nombre, descripcion, duracion_min, precio_orientativo, activo, asignacion_sala)
VALUES
    (1, 1, 'PC Gaming 60 min', 'Sesion individual en puesto gaming.', 60, 8.50, true, 'AUTOMATICA'),
    (2, 2, 'Consola 60 min', 'Sesion de consola para hasta cuatro personas.', 60, 12.00, true, 'CLIENTE'),
    (3, 3, 'Simulador Racing 60 min', 'Sesion en simulador de conduccion.', 60, 15.00, true, 'CLIENTE'),
    (4, 1, 'PC Gaming 30 min', 'Sesion corta en puesto gaming.', 30, 5.00, false, 'AUTOMATICA')
ON CONFLICT DO NOTHING;

INSERT INTO servicio_sala (id_sala, id_servicio) VALUES
    (1, 1), (2, 1), (3, 1),
    (1, 4), (2, 4), (3, 4),
    (4, 2), (5, 3)
ON CONFLICT DO NOTHING;

INSERT INTO estado_reserva (id_estado, nombre) VALUES
    (1, 'PENDIENTE'),
    (2, 'CONFIRMADA'),
    (3, 'CANCELADA'),
    (4, 'COMPLETADA')
ON CONFLICT DO NOTHING;

INSERT INTO origen_reserva (id_origen, nombre) VALUES
    (1, 'APP_MOVIL'),
    (2, 'RECEPCION'),
    (3, 'TELEFONO')
ON CONFLICT DO NOTHING;

-- Alicia tiene dos turnos consecutivos. La reserva cancelada se solapa a proposito:
-- cancelada_en no es NULL, por lo que su franja queda libre.
INSERT INTO reserva (
    id_reserva, codigo_ref, id_usuario, id_sala, id_servicio, id_estado, id_origen,
    inicio, fin, duracion_aplicada_min, precio_aplicado, fecha_creacion,
    cancelada_en, cancelada_por, motivo_cancelacion
) VALUES
    (1, 'VC2A001', 1, 1, 1, 2, 1,
     TIMESTAMPTZ '2026-11-20 17:00:00+01', TIMESTAMPTZ '2026-11-20 18:00:00+01',
     60, 8.50, TIMESTAMPTZ '2026-11-19 10:00:00+01', NULL, NULL, NULL),
    (2, 'VC2A002', 1, 1, 1, 1, 1,
     TIMESTAMPTZ '2026-11-20 18:00:00+01', TIMESTAMPTZ '2026-11-20 19:00:00+01',
     60, 8.50, TIMESTAMPTZ '2026-11-19 10:05:00+01', NULL, NULL, NULL),
    (3, 'VC2A003', 2, 1, 1, 3, 2,
     TIMESTAMPTZ '2026-11-20 17:30:00+01', TIMESTAMPTZ '2026-11-20 18:30:00+01',
     60, 8.50, TIMESTAMPTZ '2026-11-19 11:00:00+01',
     TIMESTAMPTZ '2026-11-19 11:20:00+01', 3, 'Cambio de planes'),
    (4, 'VC2A004', 2, 4, 2, 2, 2,
     TIMESTAMPTZ '2026-11-20 17:00:00+01', TIMESTAMPTZ '2026-11-20 18:00:00+01',
     60, 11.00, TIMESTAMPTZ '2026-11-19 11:10:00+01', NULL, NULL, NULL),
    (5, 'VC2A005', 1, 5, 3, 4, 2,
     TIMESTAMPTZ '2026-11-18 19:00:00+01', TIMESTAMPTZ '2026-11-18 20:00:00+01',
     60, 15.00, TIMESTAMPTZ '2026-11-17 16:00:00+01', NULL, NULL, NULL)
ON CONFLICT DO NOTHING;

-- Sincroniza las secuencias identity despues de insertar IDs de muestra explicitos.
SELECT setval(pg_get_serial_sequence('rol', 'id_rol'), (SELECT max(id_rol) FROM rol), true);
SELECT setval(pg_get_serial_sequence('usuario', 'id_usuario'), (SELECT max(id_usuario) FROM usuario), true);
SELECT setval(pg_get_serial_sequence('zona', 'id_zona'), (SELECT max(id_zona) FROM zona), true);
SELECT setval(pg_get_serial_sequence('sala', 'id_sala'), (SELECT max(id_sala) FROM sala), true);
SELECT setval(pg_get_serial_sequence('servicio', 'id_servicio'), (SELECT max(id_servicio) FROM servicio), true);
SELECT setval(pg_get_serial_sequence('estado_reserva', 'id_estado'), (SELECT max(id_estado) FROM estado_reserva), true);
SELECT setval(pg_get_serial_sequence('origen_reserva', 'id_origen'), (SELECT max(id_origen) FROM origen_reserva), true);
SELECT setval(pg_get_serial_sequence('reserva', 'id_reserva'), (SELECT max(id_reserva) FROM reserva), true);

COMMIT;
