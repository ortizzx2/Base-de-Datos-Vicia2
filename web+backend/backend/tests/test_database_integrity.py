import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError


def _assert_sqlstate(connection, statement, params, expected):
    savepoint = connection.begin_nested()
    with pytest.raises(DBAPIError) as error:
        connection.execute(text(statement), params)
    assert getattr(error.value.orig, "sqlstate", None) == expected
    savepoint.rollback()


def test_postgres_constraints_report_expected_sqlstates(test_engine):
    from datetime import datetime, timedelta, timezone

    start = datetime.now(timezone.utc) + timedelta(days=40)
    end = start + timedelta(hours=1)
    with test_engine.begin() as connection:
        _assert_sqlstate(connection,
            "INSERT INTO usuario(id_rol,nombre,telefono_e164) VALUES(999,'Invalid role','+34612345678')", {}, "23503")
        _assert_sqlstate(connection,
            "INSERT INTO usuario(id_rol,nombre,telefono_e164) VALUES(1,'Invalid phone','123')", {}, "23514")
        _assert_sqlstate(connection,
            "INSERT INTO usuario(id_rol,nombre,email,telefono_e164) VALUES(1,'Duplicate email','alicia@example.invalid','+34612345678')", {}, "23505")
        _assert_sqlstate(connection, """INSERT INTO reserva(codigo_ref,id_usuario,id_sala,id_servicio,id_estado,id_origen,inicio,fin,duracion_aplicada_min,precio_aplicado,cancelada_en)
          VALUES('TST-CHK-X',1,1,1,(SELECT id_estado FROM estado_reserva WHERE nombre='CONFIRMADA'),
          (SELECT id_origen FROM origen_reserva WHERE nombre='RECEPCION'),:start,:end,60,8.5,now())""",
          {"start": start, "end": end}, "23514")

        connection.execute(text("""INSERT INTO reserva(codigo_ref,id_usuario,id_sala,id_servicio,id_estado,id_origen,inicio,fin,duracion_aplicada_min,precio_aplicado)
          VALUES('TST-OVL-1',1,1,1,(SELECT id_estado FROM estado_reserva WHERE nombre='CONFIRMADA'),
          (SELECT id_origen FROM origen_reserva WHERE nombre='RECEPCION'),:start,:end,60,8.5)"""), {"start": start, "end": end})
        _assert_sqlstate(connection, """INSERT INTO reserva(codigo_ref,id_usuario,id_sala,id_servicio,id_estado,id_origen,inicio,fin,duracion_aplicada_min,precio_aplicado)
          VALUES('TST-OVL-2',1,1,1,(SELECT id_estado FROM estado_reserva WHERE nombre='CONFIRMADA'),
          (SELECT id_origen FROM origen_reserva WHERE nombre='RECEPCION'),:start,:end,60,8.5)""",
          {"start": start + timedelta(minutes=30), "end": end + timedelta(minutes=30)}, "23P01")
        connection.execute(text("DELETE FROM reserva WHERE codigo_ref='TST-OVL-1'"))
