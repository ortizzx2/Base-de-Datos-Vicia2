"""Asigna una contraseña local a las cuentas de prueba de recepción y administración."""
import getpass

from sqlalchemy import text

from .db import SessionLocal
from .security import hash_password


def main() -> None:
    password = getpass.getpass("Contraseña para las cuentas de personal de prueba (mínimo 8): ")
    if len(password) < 8:
        raise SystemExit("La contraseña debe tener al menos 8 caracteres")
    with SessionLocal.begin() as db:
        result = db.execute(text("""UPDATE usuario u SET password_hash=:password
          FROM rol r WHERE u.id_rol=r.id_rol AND r.nombre IN ('RECEPCION','ADMIN')
          AND u.email IS NOT NULL AND u.email LIKE '%@example.invalid'
          RETURNING u.email"""), {"password": hash_password(password)})
        emails = [row[0] for row in result]
    print("Credenciales activadas:")
    for email in emails:
        print(f"  {email}")
    if not emails:
        print("No se encontraron usuarios de personal @example.invalid. Carga Vicia2_DML.sql primero.")


if __name__ == "__main__":
    main()
