"""Pruebas de API/BD. Requieren una base aislada cargada con DDL y DML."""
from sqlalchemy import text

from app.security import hash_password


def _set_demo_passwords(engine):
    with engine.begin() as connection:
        encoded = hash_password("Vicia2-Test-Pass!")
        connection.execute(text("UPDATE usuario SET password_hash=:password WHERE id_usuario IN (1,2,3,4)"), {"password": encoded})


def _token(client, email):
    response = client.post("/api/v1/auth/login", json={"email": email, "password": "Vicia2-Test-Pass!"})
    assert response.status_code == 200, response.text
    return response.json()["token"]


def test_jwt_roles_and_private_reservation_access(api_client, test_engine):
    _set_demo_passwords(test_engine)
    client_token = _token(api_client, "alicia@example.invalid")
    reception_token = _token(api_client, "recepcion@example.invalid")

    assert api_client.get("/api/v1/usuarios", headers={"Authorization": f"Bearer {client_token}"}).status_code == 403
    assert api_client.get("/api/v1/reservas/1", headers={"Authorization": f"Bearer {client_token}"}).status_code == 200
    assert api_client.get("/api/v1/reservas", headers={"Authorization": f"Bearer {reception_token}"}).status_code == 200
    assert api_client.get("/api/v1/reservas/4", headers={"Authorization": f"Bearer {client_token}"}).status_code == 404


def test_pending_registration_completes_existing_customer_and_keeps_id(api_client, test_engine):
    _set_demo_passwords(test_engine)
    with test_engine.begin() as connection:
        connection.execute(text("UPDATE usuario SET password_hash=NULL,email=NULL WHERE id_usuario=2"))
    response = api_client.post("/api/v1/auth/registro", json={
        "nombre": "Bruno Demo", "telefono": "+999000000002", "email": "bruno.test@example.invalid", "password": "ClavePrueba123"
    })
    assert response.status_code == 201, response.text
    assert response.json()["id_usuario"] == 2
    assert response.json()["pendiente_registro"] is False


def test_registration_does_not_merge_shared_registered_phone(api_client, test_engine):
    response = api_client.post("/api/v1/auth/registro", json={
        "nombre": "Cuenta independiente", "telefono": "+999000000001",
        "email": "shared-phone.test@example.invalid", "password": "ClavePrueba123"
    })
    assert response.status_code == 201, response.text
    assert response.json()["id_usuario"] != 1
    assert response.json()["telefono"] == "+999000000001"
    with test_engine.begin() as connection:
        connection.execute(text("DELETE FROM usuario WHERE id_usuario=:id"), {"id": response.json()["id_usuario"]})


def test_mobile_booking_waits_for_staff_and_requires_room_in_client_mode(api_client, test_engine):
    from datetime import datetime, time, timedelta

    from app.domain import MADRID

    _set_demo_passwords(test_engine)
    client_token = _token(api_client, "alicia@example.invalid")
    staff_token = _token(api_client, "recepcion@example.invalid")
    headers = {"Authorization": f"Bearer {client_token}"}
    day = datetime.now(MADRID).date() + timedelta(days=12)
    start = datetime.combine(day, time(10), MADRID).isoformat()

    missing_room = api_client.post("/api/v1/reservas", json={"id_servicio": 2, "inicio": start}, headers=headers)
    assert missing_room.status_code == 400
    assert missing_room.json()["codigo"] == "SALA_REQUERIDA"

    booking_id = None
    try:
        created = api_client.post("/api/v1/reservas", json={"id_servicio": 2, "id_sala": 4, "inicio": start}, headers=headers)
        assert created.status_code == 201, created.text
        booking_id = created.json()["id_reserva"]
        assert created.json()["estado"] == "PENDIENTE"
        confirmed = api_client.patch(f"/api/v1/reservas/{booking_id}/estado", json={"estado": "CONFIRMADA"},
                                     headers={"Authorization": f"Bearer {staff_token}"})
        assert confirmed.status_code == 200
        assert confirmed.json()["estado"] == "CONFIRMADA"
    finally:
        if booking_id is not None:
            with test_engine.begin() as connection:
                connection.execute(text("DELETE FROM reserva WHERE id_reserva=:id"), {"id": booking_id})


def test_cancellation_transaction_releases_slot_for_reception(api_client, test_engine):
    from datetime import datetime, time, timedelta, timezone

    from app.domain import MADRID

    _set_demo_passwords(test_engine)
    client_token = _token(api_client, "alicia@example.invalid")
    staff_token = _token(api_client, "recepcion@example.invalid")
    day = datetime.now(MADRID).date() + timedelta(days=15)
    start = datetime.combine(day, time(16), MADRID)
    start_utc = start.astimezone(timezone.utc)
    end_utc = (start + timedelta(hours=1)).astimezone(timezone.utc)
    with test_engine.begin() as connection:
        booking_id = connection.execute(text("""INSERT INTO reserva(codigo_ref,id_usuario,id_sala,id_servicio,id_estado,id_origen,inicio,fin,duracion_aplicada_min,precio_aplicado)
          VALUES('TST-CANCEL',1,1,1,(SELECT id_estado FROM estado_reserva WHERE nombre='PENDIENTE'),
          (SELECT id_origen FROM origen_reserva WHERE nombre='APP_MOVIL'),:start,:end,60,8.5) RETURNING id_reserva"""),
                                            {"start": start_utc, "end": end_utc}).scalar_one()
    try:
        cancelled = api_client.patch(f"/api/v1/reservas/{booking_id}/cancelar", json={"motivo": "Cambio de planes"},
                                     headers={"Authorization": f"Bearer {client_token}"})
        assert cancelled.status_code == 200, cancelled.text
        assert cancelled.json()["estado"] == "CANCELADA"
        with test_engine.connect() as connection:
            row = connection.execute(text("SELECT cancelada_en,cancelada_por,motivo_cancelacion FROM reserva WHERE id_reserva=:id"), {"id": booking_id}).one()
        assert row[0] is not None and row[1] == 1 and row[2] == "Cambio de planes"

        replacement = api_client.post("/api/v1/reservas", json={"id_servicio": 1, "id_sala": 1, "id_usuario": 1,
            "origen": "RECEPCION", "inicio": start.isoformat()}, headers={"Authorization": f"Bearer {staff_token}"})
        assert replacement.status_code == 201, replacement.text
        assert replacement.json()["estado"] == "CONFIRMADA"
        with test_engine.begin() as connection:
            connection.execute(text("DELETE FROM reserva WHERE id_reserva=:id"), {"id": replacement.json()["id_reserva"]})
    finally:
        with test_engine.begin() as connection:
            connection.execute(text("DELETE FROM reserva WHERE id_reserva=:id"), {"id": booking_id})


def test_simultaneous_last_automatic_room_slot_has_one_winner(api_client, test_engine):
    """Ocupa dos de los tres puestos PC y lanza dos solicitudes simultáneas al último."""
    from concurrent.futures import ThreadPoolExecutor
    from datetime import date, datetime, time, timedelta, timezone

    from app.domain import MADRID

    _set_demo_passwords(test_engine)
    token = _token(api_client, "alicia@example.invalid")
    day = datetime.now(MADRID).date() + timedelta(days=8)
    start = datetime.combine(day, time(18, 0), MADRID)
    end = start + timedelta(minutes=60)
    start_utc, end_utc = start.astimezone(timezone.utc), end.astimezone(timezone.utc)
    with test_engine.begin() as connection:
        connection.execute(text("""DELETE FROM reserva WHERE codigo_ref LIKE 'TST-AUTO-%'"""))
        connection.execute(text("""INSERT INTO reserva(codigo_ref,id_usuario,id_sala,id_servicio,id_estado,id_origen,inicio,fin,duracion_aplicada_min,precio_aplicado)
          SELECT :code,1,:room,1,(SELECT id_estado FROM estado_reserva WHERE nombre='CONFIRMADA'),
          (SELECT id_origen FROM origen_reserva WHERE nombre='RECEPCION'),:start,:end,60,8.50"""),
                           [{"code": f"TST-AUTO-{room}", "room": room, "start": start_utc, "end": end_utc} for room in (1, 2)])
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"id_servicio": 1, "inicio": start.isoformat()}
    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(api_client.post, "/api/v1/reservas", json=payload, headers=headers) for _ in range(2)]
            statuses = sorted(f.result().status_code for f in futures)
        assert statuses == [201, 409]
    finally:
        with test_engine.begin() as connection:
            connection.execute(text("DELETE FROM reserva WHERE codigo_ref LIKE 'TST-AUTO-%' OR (id_usuario=1 AND inicio=:start)"), {"start": start_utc})
