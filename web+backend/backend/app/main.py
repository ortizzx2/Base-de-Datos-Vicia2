from datetime import date, datetime, timedelta, timezone

import jwt
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .domain import MADRID, aggregate_availability, client_can_cancel, operational_date_for_start, operational_window, should_complete_pending_registration, slot_intervals, valid_transition
from .errors import ApiError, api_error_handler, validation_error_handler
from .security import create_token, hash_password, verify_password

app = FastAPI(title="Vicia2 API", version="1.0.0", openapi_url="/api/v1/openapi.json", docs_url="/docs")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_exception_handler(ApiError, api_error_handler)
app.add_exception_handler(__import__('fastapi').exceptions.RequestValidationError, validation_error_handler)
api = __import__('fastapi').APIRouter(prefix="/api/v1")
bearer_scheme = HTTPBearer(auto_error=False)


class Registration(BaseModel):
    nombre: str = Field(min_length=1, max_length=80)
    telefono: str = Field(pattern=r"^[+][1-9][0-9]{7,14}$")
    email: EmailStr
    password: str = Field(min_length=8)


class Login(BaseModel):
    email: EmailStr
    password: str


class ProfileInput(BaseModel):
    nombre: str = Field(min_length=1, max_length=80)
    telefono: str = Field(pattern=r"^[+][1-9][0-9]{7,14}$")
    email: EmailStr
    avatar_url: str | None = Field(default=None, max_length=255)


class PasswordInput(BaseModel):
    password_actual: str
    password_nueva: str = Field(min_length=8)


class BookingInput(BaseModel):
    id_servicio: int
    inicio: datetime
    id_sala: int | None = None
    id_usuario: int | None = None
    origen: str | None = None


class CancelInput(BaseModel):
    motivo: str | None = Field(default=None, max_length=255)


class StatusInput(BaseModel):
    estado: str


class ActiveInput(BaseModel):
    activo: bool


class ClientCreate(BaseModel):
    nombre: str = Field(min_length=1, max_length=80)
    telefono: str = Field(pattern=r"^[+][1-9][0-9]{7,14}$")
    email: EmailStr | None = None


class ServiceInput(BaseModel):
    id_zona: int
    nombre: str = Field(min_length=1, max_length=80)
    descripcion: str | None = Field(default=None, max_length=255)
    duracion_min: int = Field(gt=0)
    precio_orientativo: float = Field(ge=0)
    asignacion_sala: str
    salas: list[int] = Field(min_length=1)

    def valid(self):
        if self.asignacion_sala not in {"CLIENTE", "AUTOMATICA"}:
            raise ApiError(400, "DATOS_INVALIDOS", "asignacion_sala debe ser CLIENTE o AUTOMATICA")


def user_view(row):
    return {"id_usuario": row["id_usuario"], "rol": row["rol"], "nombre": row["nombre"], "email": row["email"],
            "telefono": row["telefono_e164"], "avatar_url": row["avatar_url"], "activo": row["activo"],
            "fecha_alta": row["fecha_alta"].isoformat(), "pendiente_registro": row["rol"] == "CLIENTE" and row["password_hash"] is None}


def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme), db: Session = Depends(get_db)):
    if not credentials:
        raise ApiError(401, "NO_AUTORIZADO", "Token ausente o inválido")
    try:
        payload = jwt.decode(credentials.credentials, get_settings().jwt_secret, algorithms=["HS256"])
        row = db.execute(text("SELECT u.*, r.nombre AS rol FROM usuario u JOIN rol r USING(id_rol) WHERE u.id_usuario=:id AND u.activo"), {"id": int(payload["sub"])}).mappings().first()
    except Exception:
        row = None
    if row is None:
        raise ApiError(401, "NO_AUTORIZADO", "Token ausente o inválido")
    return row


def staff(user=Depends(current_user)):
    if user["rol"] not in ("RECEPCION", "ADMIN"):
        raise ApiError(403, "PROHIBIDO", "Solo personal de recepción")
    return user


@api.post("/auth/registro", status_code=201)
def register(body: Registration, db: Session = Depends(get_db)):
    email = str(body.email).lower()
    pending = db.execute(text("SELECT id_usuario FROM usuario u JOIN rol r USING(id_rol) WHERE r.nombre='CLIENTE' AND password_hash IS NULL AND telefono_e164=:phone"), {"phone": body.telefono}).all()
    try:
        if should_complete_pending_registration(len(pending)):
            row_id = pending[0][0]
            result = db.execute(text("UPDATE usuario SET nombre=:name,email=:email,password_hash=:password WHERE id_usuario=:id RETURNING id_usuario"), {"name": body.nombre, "email": email, "password": hash_password(body.password), "id": row_id}).first()
        else:
            result = db.execute(text("INSERT INTO usuario(id_rol,nombre,email,telefono_e164,password_hash) SELECT id_rol,:name,:email,:phone,:password FROM rol WHERE nombre='CLIENTE' RETURNING id_usuario"), {"name": body.nombre, "email": email, "phone": body.telefono, "password": hash_password(body.password)}).first()
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "EMAIL_EN_USO", "El email ya está registrado")
    row = db.execute(text("SELECT u.*,r.nombre rol FROM usuario u JOIN rol r USING(id_rol) WHERE id_usuario=:id"), {"id": result[0]}).mappings().one()
    return user_view(row)


@api.post("/auth/login")
def login(body: Login, db: Session = Depends(get_db)):
    row = db.execute(text("SELECT u.*,r.nombre rol FROM usuario u JOIN rol r USING(id_rol) WHERE lower(email)=lower(:email) AND activo"), {"email": str(body.email)}).mappings().first()
    if not row or not row["password_hash"] or not verify_password(body.password, row["password_hash"]):
        raise ApiError(401, "NO_AUTORIZADO", "Email o contraseña incorrectos")
    return {"token": create_token(row["id_usuario"], row["rol"]), "usuario": user_view(row)}


@api.get("/usuarios")
def search_clients(q: str | None = None, pendiente_registro: bool | None = None, db: Session = Depends(get_db), _=Depends(staff)):
    rows = db.execute(text("""SELECT u.*,r.nombre rol FROM usuario u JOIN rol r USING(id_rol)
      WHERE r.nombre='CLIENTE' AND (CAST(:q AS text) IS NULL OR concat_ws(' ',u.nombre,u.telefono_e164,u.email) ILIKE '%'||CAST(:q AS text)||'%')
      AND (CAST(:pending AS boolean) IS NULL OR (u.password_hash IS NULL)=CAST(:pending AS boolean)) ORDER BY u.nombre LIMIT 100"""), {"q": q, "pending": pendiente_registro}).mappings()
    return [user_view(row) for row in rows]


@api.post("/usuarios", status_code=201)
def create_client(body: ClientCreate, db: Session = Depends(get_db), _=Depends(staff)):
    try:
        result = db.execute(text("INSERT INTO usuario(id_rol,nombre,email,telefono_e164) SELECT id_rol,:name,:email,:phone FROM rol WHERE nombre='CLIENTE' RETURNING id_usuario"), {"name": body.nombre, "email": str(body.email).lower() if body.email else None, "phone": body.telefono}).first()
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "EMAIL_EN_USO", "El email ya está registrado")
    row = db.execute(text("SELECT u.*,r.nombre rol FROM usuario u JOIN rol r USING(id_rol) WHERE id_usuario=:id"), {"id": result[0]}).mappings().one()
    return user_view(row)


@api.get("/usuarios/me")
def profile(user=Depends(current_user)):
    return user_view(user)


@api.put("/usuarios/me")
def update_profile(body: ProfileInput, db: Session = Depends(get_db), user=Depends(current_user)):
    try:
        db.execute(text("UPDATE usuario SET nombre=:name,telefono_e164=:phone,email=:email,avatar_url=:avatar WHERE id_usuario=:id"), {"name": body.nombre, "phone": body.telefono, "email": str(body.email).lower(), "avatar": body.avatar_url, "id": user["id_usuario"]})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "EMAIL_EN_USO", "El email ya lo usa otro usuario")
    row = db.execute(text("SELECT u.*,r.nombre rol FROM usuario u JOIN rol r USING(id_rol) WHERE id_usuario=:id"), {"id": user["id_usuario"]}).mappings().one()
    return user_view(row)


@api.put("/usuarios/me/password", status_code=204)
def update_password(body: PasswordInput, db: Session = Depends(get_db), user=Depends(current_user)):
    if not user["password_hash"] or not verify_password(body.password_actual, user["password_hash"]):
        raise ApiError(401, "NO_AUTORIZADO", "La contraseña actual no es correcta")
    db.execute(text("UPDATE usuario SET password_hash=:password WHERE id_usuario=:id"), {"password": hash_password(body.password_nueva), "id": user["id_usuario"]})
    db.commit()
    return None


@api.get("/zonas")
def zones(db: Session = Depends(get_db), _=Depends(current_user)):
    return [dict(row) for row in db.execute(text("SELECT id_zona,nombre FROM zona ORDER BY nombre")).mappings()]


@api.get("/servicios")
def services(zona: int | None = None, activo: bool | None = True, db: Session = Depends(get_db), user=Depends(current_user)):
    if user["rol"] == "CLIENTE":
        activo = True
    rows = db.execute(text("""SELECT s.*,z.nombre zona FROM servicio s JOIN zona z USING(id_zona)
      WHERE (CAST(:zone AS integer) IS NULL OR s.id_zona=CAST(:zone AS integer)) AND (CAST(:active AS boolean) IS NULL OR s.activo=CAST(:active AS boolean)) ORDER BY z.nombre,s.nombre"""), {"zone": zona, "active": activo}).mappings()
    return [service_view(db, row) for row in rows]


def service_view(db, row):
    rooms = db.execute(text("SELECT sa.id_sala,sa.nombre FROM sala sa JOIN servicio_sala ss USING(id_sala) WHERE ss.id_servicio=:id AND ss.activo ORDER BY sa.id_sala"), {"id": row["id_servicio"]}).mappings()
    return {"id_servicio": row["id_servicio"], "id_zona": row["id_zona"], "zona": row["zona"], "nombre": row["nombre"], "descripcion": row["descripcion"], "duracion_min": row["duracion_min"], "precio_orientativo": float(row["precio_orientativo"]), "activo": row["activo"], "asignacion_sala": row["asignacion_sala"], "salas": [dict(r) for r in rooms]}


@api.get("/servicios/{service_id}")
def get_service(service_id: int, db: Session = Depends(get_db), user=Depends(current_user)):
    row = db.execute(text("SELECT s.*,z.nombre zona FROM servicio s JOIN zona z USING(id_zona) WHERE id_servicio=:id AND (:staff OR activo)"), {"id": service_id, "staff": user["rol"] != "CLIENTE"}).mappings().first()
    if not row: raise ApiError(404, "NO_ENCONTRADO", "Servicio no encontrado")
    return service_view(db, row)


def write_service(body: ServiceInput, db: Session, service_id: int | None = None):
    body.valid()
    try:
        if service_id is None:
            service_id = db.execute(text("""INSERT INTO servicio(id_zona,nombre,descripcion,duracion_min,precio_orientativo,asignacion_sala)
              VALUES(:zone,:name,:description,:duration,:price,:assignment) RETURNING id_servicio"""), {"zone": body.id_zona, "name": body.nombre, "description": body.descripcion, "duration": body.duracion_min, "price": body.precio_orientativo, "assignment": body.asignacion_sala}).scalar_one()
        else:
            exists = db.execute(text("SELECT 1 FROM servicio WHERE id_servicio=:id"), {"id": service_id}).first()
            if not exists: raise ApiError(404, "NO_ENCONTRADO", "Servicio no encontrado")
            db.execute(text("""UPDATE servicio SET id_zona=:zone,nombre=:name,descripcion=:description,duracion_min=:duration,
              precio_orientativo=:price,asignacion_sala=:assignment WHERE id_servicio=:id"""), {"zone": body.id_zona, "name": body.nombre, "description": body.descripcion, "duration": body.duracion_min, "price": body.precio_orientativo, "assignment": body.asignacion_sala, "id": service_id})
            for existing in db.execute(text("SELECT id_sala FROM servicio_sala WHERE id_servicio=:id"), {"id": service_id}).scalars():
                db.execute(text("UPDATE servicio_sala SET activo=:active WHERE id_servicio=:service AND id_sala=:room"), {"active": existing in set(body.salas), "service": service_id, "room": existing})
        for room_id in set(body.salas):
            db.execute(text("INSERT INTO servicio_sala(id_sala,id_servicio) VALUES(:room,:service) ON CONFLICT(id_sala,id_servicio) DO UPDATE SET activo=true"), {"room": room_id, "service": service_id})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(400, "DATOS_INVALIDOS", "Zona, sala o servicio no válidos; comprueba también que el nombre no esté duplicado")
    row = db.execute(text("SELECT s.*,z.nombre zona FROM servicio s JOIN zona z USING(id_zona) WHERE id_servicio=:id"), {"id": service_id}).mappings().one()
    return service_view(db, row)


@api.post("/servicios", status_code=201)
def create_service(body: ServiceInput, db: Session = Depends(get_db), _=Depends(staff)):
    return write_service(body, db)


@api.put("/servicios/{service_id}")
def update_service(service_id: int, body: ServiceInput, db: Session = Depends(get_db), _=Depends(staff)):
    return write_service(body, db, service_id)


@api.patch("/servicios/{service_id}/activo")
def toggle_service(service_id: int, body: ActiveInput, db: Session = Depends(get_db), _=Depends(staff)):
    result = db.execute(text("UPDATE servicio SET activo=:active WHERE id_servicio=:id"), {"active": body.activo, "id": service_id})
    if result.rowcount == 0: raise ApiError(404, "NO_ENCONTRADO", "Servicio no encontrado")
    db.commit()
    row = db.execute(text("SELECT s.*,z.nombre zona FROM servicio s JOIN zona z USING(id_zona) WHERE id_servicio=:id"), {"id": service_id}).mappings().one()
    return service_view(db, row)


@api.get("/servicios/{service_id}/disponibilidad")
def availability(service_id: int, fecha: date, id_sala: int | None = None, db: Session = Depends(get_db), user=Depends(current_user)):
    service = db.execute(text("SELECT * FROM servicio WHERE id_servicio=:id AND activo"), {"id": service_id}).mappings().first()
    if not service: raise ApiError(404, "NO_ENCONTRADO", "Servicio no encontrado")
    rooms = db.execute(text("SELECT sa.* FROM sala sa JOIN servicio_sala ss USING(id_sala) WHERE ss.id_servicio=:id AND ss.activo AND (CAST(:room AS integer) IS NULL OR sa.id_sala=CAST(:room AS integer)) ORDER BY sa.id_sala"), {"id": service_id, "room": id_sala}).mappings().all()
    result = []
    for room in rooms:
        slots = []
        for local_cursor, local_end in slot_intervals(fecha, room["hora_apertura"], room["hora_cierre"], service["duracion_min"]):
            slot_start, slot_end = local_cursor.astimezone(timezone.utc), local_end.astimezone(timezone.utc)
            busy = db.execute(text("SELECT EXISTS(SELECT 1 FROM reserva WHERE id_sala=:room AND cancelada_en IS NULL AND tstzrange(inicio,fin,'[)') && tstzrange(:start,:end,'[)'))"), {"room": room["id_sala"], "start": slot_start, "end": slot_end}).scalar()
            slot = {"inicio": local_cursor.isoformat(), "fin": local_end.isoformat(), "libre": not busy}
            if user["rol"] in ("RECEPCION", "ADMIN") and busy:
                slot["ocupada_por"] = db.execute(text("SELECT o.nombre FROM reserva r JOIN origen_reserva o USING(id_origen) WHERE r.id_sala=:room AND r.cancelada_en IS NULL AND tstzrange(r.inicio,r.fin,'[)') && tstzrange(:start,:end,'[)') LIMIT 1"), {"room": room["id_sala"], "start": slot_start, "end": slot_end}).scalar()
            slots.append(slot)
        result.append({"id_sala": room["id_sala"], "sala": room["nombre"], "franjas": slots})
    if service["asignacion_sala"] == "AUTOMATICA" and user["rol"] == "CLIENTE":
        return [{"franjas": aggregate_availability([item["franjas"] for item in result])}]
    return result


def booking_view(db: Session, booking_id: int):
    row = db.execute(text("""SELECT r.*,u.id_usuario,u.nombre cliente_nombre,u.telefono_e164,u.password_hash,
      s.nombre sala_nombre,v.nombre servicio_nombre,e.nombre estado,o.nombre origen
      FROM reserva r JOIN usuario u USING(id_usuario) JOIN sala s USING(id_sala)
      JOIN servicio v USING(id_servicio) JOIN estado_reserva e USING(id_estado)
      JOIN origen_reserva o USING(id_origen) WHERE r.id_reserva=:id"""), {"id": booking_id}).mappings().first()
    return {"id_reserva": row["id_reserva"], "codigo_ref": row["codigo_ref"],
            "cliente": {"id_usuario": row["id_usuario"], "nombre": row["cliente_nombre"], "telefono": row["telefono_e164"], "pendiente_registro": row["password_hash"] is None},
            "sala": {"id_sala": row["id_sala"], "nombre": row["sala_nombre"]},
            "servicio": {"id_servicio": row["id_servicio"], "nombre": row["servicio_nombre"]}, "estado": row["estado"],
            "origen": row["origen"], "inicio": row["inicio"].isoformat(), "fin": row["fin"].isoformat(),
            "duracion_aplicada_min": row["duracion_aplicada_min"], "precio_aplicado": float(row["precio_aplicado"]),
            "fecha_creacion": row["fecha_creacion"].isoformat(), "cancelada_en": row["cancelada_en"].isoformat() if row["cancelada_en"] else None,
            "cancelada_por": row["cancelada_por"], "motivo_cancelacion": row["motivo_cancelacion"]}


@api.post("/reservas", status_code=201)
def create_booking(body: BookingInput, db: Session = Depends(get_db), user=Depends(current_user)):
    is_staff = user["rol"] in ("RECEPCION", "ADMIN")
    if not is_staff and (body.id_usuario is not None or body.origen is not None):
        raise ApiError(403, "PROHIBIDO", "Solo recepción puede reservar para otro cliente")
    if body.inicio.tzinfo is None or body.inicio.utcoffset() is None:
        raise ApiError(400, "DATOS_INVALIDOS", "inicio debe incluir zona horaria")
    service = db.execute(text("SELECT * FROM servicio WHERE id_servicio=:id AND activo"), {"id": body.id_servicio}).mappings().first()
    if not service: raise ApiError(400, "SERVICIO_INACTIVO", "El servicio no existe o está inactivo")
    if body.inicio <= datetime.now(timezone.utc): raise ApiError(400, "INICIO_PASADO", "La reserva debe empezar en el futuro")
    if service["asignacion_sala"] == "CLIENTE" and body.id_sala is None:
        raise ApiError(400, "SALA_REQUERIDA", "Debes seleccionar una sala")
    if service["asignacion_sala"] == "AUTOMATICA" and not is_staff and body.id_sala is not None:
        raise ApiError(400, "SALA_NO_SELECCIONABLE", "El puesto se asigna automáticamente")
    customer_id = body.id_usuario if is_staff and body.id_usuario else user["id_usuario"]
    origin = body.origen if is_staff and body.origen else ("RECEPCION" if is_staff else "APP_MOVIL")
    if origin not in ({"RECEPCION", "TELEFONO"} if is_staff else {"APP_MOVIL"}):
        raise ApiError(400, "DATOS_INVALIDOS", "Origen no válido")
    rooms = db.execute(text("""SELECT sa.* FROM sala sa JOIN servicio_sala ss USING(id_sala)
      WHERE ss.id_servicio=:service AND ss.activo AND (CAST(:room AS integer) IS NULL OR sa.id_sala=CAST(:room AS integer))
      ORDER BY random()"""), {"service": body.id_servicio, "room": body.id_sala}).mappings().all()
    if not rooms: raise ApiError(400, "SALA_INCOMPATIBLE", "No hay salas compatibles para el servicio")
    duration = service["duracion_min"]
    start_utc = body.inicio.astimezone(timezone.utc)
    end_utc = start_utc + timedelta(minutes=duration)
    local_start = start_utc.astimezone(MADRID)
    for room in rooms:
        operational_date = operational_date_for_start(local_start, room["hora_apertura"], room["hora_cierre"])
        opening, closing = operational_window(operational_date, room["hora_apertura"], room["hora_cierre"])
        closing = closing.astimezone(timezone.utc)
        if start_utc < opening.astimezone(timezone.utc) or end_utc > closing:
            continue
        try:
            result = db.execute(text("""INSERT INTO reserva(codigo_ref,id_usuario,id_sala,id_servicio,id_estado,id_origen,inicio,fin,
              duracion_aplicada_min,precio_aplicado) SELECT :code,:user,:room,:service,
              (SELECT id_estado FROM estado_reserva WHERE nombre=:status),(SELECT id_origen FROM origen_reserva WHERE nombre=:origin),
              :start,:end,:duration,:price RETURNING id_reserva"""), {"code": "VC2" + __import__('secrets').token_hex(4).upper(), "user": customer_id,
              "room": room["id_sala"], "service": body.id_servicio, "status": "CONFIRMADA" if is_staff else "PENDIENTE",
              "origin": origin, "start": start_utc, "end": end_utc, "duration": duration, "price": service["precio_orientativo"]}).first()
            db.commit()
            return booking_view(db, result[0])
        except IntegrityError as exc:
            db.rollback()
            if getattr(getattr(exc, "orig", None), "sqlstate", None) != "23P01":
                raise ApiError(400, "DATOS_INVALIDOS", "No se pudo crear la reserva")
    raise ApiError(409, "FRANJA_OCUPADA", "La franja ya está ocupada")


@api.get("/reservas")
def agenda(fecha: date | None = None, q: str | None = None, id_sala: int | None = None, estado: str | None = None, incluir_canceladas: bool = False,
           db: Session = Depends(get_db), _=Depends(staff)):
    fecha = fecha or datetime.now(MADRID).date()
    rooms = db.execute(text("SELECT id_sala,hora_apertura,hora_cierre FROM sala WHERE (CAST(:room AS integer) IS NULL OR id_sala=CAST(:room AS integer))"), {"room": id_sala}).mappings().all()
    windows, params = [], {"state": estado, "cancelled": incluir_canceladas, "q": q}
    for index, room in enumerate(rooms):
        opening = datetime.combine(fecha, room["hora_apertura"], MADRID).astimezone(timezone.utc)
        close_day = fecha + (timedelta(days=1) if room["hora_cierre"] < room["hora_apertura"] else timedelta())
        closing = datetime.combine(close_day, room["hora_cierre"], MADRID).astimezone(timezone.utc)
        windows.append(f"(r.id_sala=:room{index} AND r.inicio>=:start{index} AND r.inicio<:end{index})")
        params.update({f"room{index}": room["id_sala"], f"start{index}": opening, f"end{index}": closing})
    if not windows:
        return []
    query = f"""SELECT r.id_reserva FROM reserva r JOIN usuario u USING(id_usuario)
      JOIN estado_reserva e USING(id_estado) WHERE ({' OR '.join(windows)})
      AND (CAST(:state AS text) IS NULL OR e.nombre=CAST(:state AS text))
      AND (:cancelled OR e.nombre <> 'CANCELADA')
      AND (CAST(:q AS text) IS NULL OR concat_ws(' ',u.nombre,u.telefono_e164,r.codigo_ref) ILIKE '%'||CAST(:q AS text)||'%')
      ORDER BY r.inicio"""
    rows = db.execute(text(query), params).scalars()
    return [booking_view(db, reservation_id) for reservation_id in rows]


@api.get("/reservas/mias")
def my_bookings(periodo: str = "todas", db: Session = Depends(get_db), user=Depends(current_user)):
    if user["rol"] != "CLIENTE": raise ApiError(403, "PROHIBIDO", "Esta operación es solo para clientes")
    condition = "" if periodo == "todas" else ("AND r.inicio >= now()" if periodo == "futuras" else "AND r.inicio < now()")
    ids = db.execute(text(f"SELECT r.id_reserva FROM reserva r WHERE r.id_usuario=:id {condition} ORDER BY r.inicio DESC"), {"id": user["id_usuario"]}).scalars()
    return [booking_view(db, item) for item in ids]


@api.get("/reservas/{booking_id}")
def get_booking(booking_id: int, db: Session = Depends(get_db), user=Depends(current_user)):
    owner = db.execute(text("SELECT id_usuario FROM reserva WHERE id_reserva=:id"), {"id": booking_id}).scalar()
    if owner is None or (user["rol"] == "CLIENTE" and owner != user["id_usuario"]):
        raise ApiError(404, "NO_ENCONTRADO", "Reserva no encontrada")
    return booking_view(db, booking_id)


@api.patch("/reservas/{booking_id}/cancelar")
def cancel_booking(booking_id: int, body: CancelInput | None = None, db: Session = Depends(get_db), user=Depends(current_user)):
    booking = db.execute(text("SELECT r.*,e.nombre estado FROM reserva r JOIN estado_reserva e USING(id_estado) WHERE id_reserva=:id FOR UPDATE"), {"id": booking_id}).mappings().first()
    if not booking or (user["rol"] == "CLIENTE" and booking["id_usuario"] != user["id_usuario"]):
        raise ApiError(404, "NO_ENCONTRADO", "Reserva no encontrada")
    if booking["estado"] in ("CANCELADA", "COMPLETADA"):
        raise ApiError(409, "TRANSICION_NO_PERMITIDA", "La reserva ya no se puede cancelar")
    if user["rol"] == "CLIENTE":
        if not client_can_cancel(datetime.now(timezone.utc), booking["inicio"], get_settings().plazo_cancelacion_horas):
            raise ApiError(409, "PLAZO_CANCELACION_VENCIDO", "Contacta con recepción para cancelar esta reserva")
    db.execute(text("UPDATE reserva SET id_estado=(SELECT id_estado FROM estado_reserva WHERE nombre='CANCELADA'),cancelada_en=now(),cancelada_por=:by,motivo_cancelacion=:reason WHERE id_reserva=:id"), {"by": user["id_usuario"], "reason": body.motivo if body else None, "id": booking_id})
    db.commit()
    return booking_view(db, booking_id)


@api.patch("/reservas/{booking_id}/estado")
def change_status(booking_id: int, body: StatusInput, db: Session = Depends(get_db), _=Depends(staff)):
    booking = db.execute(text("SELECT e.nombre FROM reserva r JOIN estado_reserva e USING(id_estado) WHERE id_reserva=:id FOR UPDATE"), {"id": booking_id}).first()
    if not booking: raise ApiError(404, "NO_ENCONTRADO", "Reserva no encontrada")
    if body.estado not in {"CONFIRMADA", "COMPLETADA"} or not valid_transition(booking[0], body.estado):
        raise ApiError(409, "TRANSICION_NO_PERMITIDA", "Transición de estado no permitida")
    db.execute(text("UPDATE reserva SET id_estado=(SELECT id_estado FROM estado_reserva WHERE nombre=:state) WHERE id_reserva=:id"), {"state": body.estado, "id": booking_id})
    db.commit()
    return booking_view(db, booking_id)


app.include_router(api)


@app.get("/health")
def health():
    return {"status": "ok"}
