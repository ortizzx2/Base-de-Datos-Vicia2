"""Cliente HTTP para consumir la API REST de Salón Gaming Vicia2 (FastAPI)."""
from __future__ import annotations

import os
import re
from datetime import datetime
from typing import Any

import httpx

DEFAULT_API_URL = os.getenv("VICIA2_API_URL", "http://localhost:3000/api/v1").rstrip("/")
STAFF_ROLES = {"RECEPCION", "ADMIN"}
E164_RE = re.compile(r"^[+][1-9][0-9]{7,14}$")


class ApiClientError(Exception):
    def __init__(self, message: str, status_code: int | None = None, code: str | None = None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


def normalizar_telefono_e164(raw: str) -> str:
    clean = re.sub(r"[\s\-().]", "", raw or "")
    if not clean:
        return ""
    if clean.startswith("+"):
        return clean
    if clean.startswith("00"):
        return "+" + clean[2:]
    if re.match(r"^[6789]\d{8}$", clean):
        return "+34" + clean
    return clean


def es_telefono_e164_valido(tel: str) -> bool:
    return bool(E164_RE.match(tel or ""))


def format_hora(iso: str | None) -> str:
    if not iso:
        return "--:--"
    try:
        dt = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        return dt.strftime("%H:%M")
    except ValueError:
        return iso[:5]


def format_fecha_hora(iso: str | None) -> str:
    if not iso:
        return "—"
    try:
        dt = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        return dt.strftime("%d/%m/%Y %H:%M")
    except ValueError:
        return iso


def format_origen(origen: str | None) -> str:
    mapping = {
        "APP_MOVIL": "App móvil",
        "RECEPCION": "Recepción",
        "TELEFONO": "Teléfono",
    }
    return mapping.get((origen or "").upper(), origen or "—")


def format_estado(estado: str | None) -> str:
    mapping = {
        "PENDIENTE": "Pendiente",
        "CONFIRMADA": "Confirmada",
        "COMPLETADA": "Completada",
        "CANCELADA": "Cancelada",
    }
    return mapping.get((estado or "").upper(), estado or "—")


class Vicia2ApiClient:
    """Cliente síncrono ligero sobre httpx para los endpoints de personal de Vicia2."""

    def __init__(self, base_url: str = DEFAULT_API_URL):
        self.base_url = base_url.rstrip("/")
        self.token: str | None = None
        self.usuario: dict[str, Any] | None = None
        self._client = httpx.Client(base_url=self.base_url, timeout=12.0)

    def close(self) -> None:
        self._client.close()

    def _headers(self) -> dict[str, str]:
        headers = {"Accept": "application/json", "Content-Type": "application/json"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        return headers

    def _request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_body: dict[str, Any] | None = None,
    ) -> Any:
        try:
            response = self._client.request(
                method,
                path,
                params={k: v for k, v in (params or {}).items() if v is not None and v != ""},
                json=json_body,
                headers=self._headers(),
            )
        except httpx.TimeoutException as exc:
            raise ApiClientError(
                "El servidor tardó demasiado en responder. Comprueba que la API esté activa."
            ) from exc
        except httpx.HTTPError as exc:
            raise ApiClientError(
                f"No se pudo conectar con la API ({self.base_url}). Verifica que el servidor esté encendido."
            ) from exc

        if response.status_code == 204:
            return None

        data: Any = None
        try:
            data = response.json()
        except ValueError:
            data = None

        if response.is_success:
            return data

        code = data.get("codigo") if isinstance(data, dict) else None
        msg = data.get("mensaje") if isinstance(data, dict) else None

        if not msg:
            if response.status_code == 401:
                msg = "Credenciales incorrectas o sesión expirada."
            elif response.status_code == 403:
                msg = "No tienes permisos para realizar esta operación."
            elif response.status_code == 404:
                msg = "No se encontró el recurso solicitado."
            elif response.status_code == 409:
                msg = "Conflicto al guardar los datos (franja ocupada o registro duplicado)."
            else:
                msg = f"Error del servidor (HTTP {response.status_code})."

        raise ApiClientError(msg, status_code=response.status_code, code=code)

    # --- Auth ---
    def login(self, email: str, password: str) -> dict[str, Any]:
        data = self._request(
            "POST",
            "/auth/login",
            json_body={"email": email.strip(), "password": password},
        )
        usuario = data.get("usuario") or {}
        rol = str(usuario.get("rol", "")).upper()
        if rol not in STAFF_ROLES:
            self.logout()
            raise ApiClientError("Acceso restringido a personal de Vicia2", status_code=403)
        self.token = data["token"]
        self.usuario = usuario
        return usuario

    def logout(self) -> None:
        self.token = None
        self.usuario = None

    def get_me(self) -> dict[str, Any]:
        user = self._request("GET", "/usuarios/me")
        self.usuario = user
        return user

    def update_me(
        self,
        *,
        nombre: str,
        telefono: str,
        email: str,
        avatar_url: str | None = None,
    ) -> dict[str, Any]:
        user = self._request(
            "PUT",
            "/usuarios/me",
            json_body={
                "nombre": nombre.strip(),
                "telefono": telefono.strip(),
                "email": email.strip(),
                "avatar_url": avatar_url.strip() if avatar_url and avatar_url.strip() else None,
            },
        )
        self.usuario = user
        return user

    def update_password(self, password_actual: str, password_nueva: str) -> None:
        self._request(
            "PUT",
            "/usuarios/me/password",
            json_body={
                "password_actual": password_actual,
                "password_nueva": password_nueva,
            },
        )

    # --- Zonas y Servicios ---
    def list_zonas(self) -> list[dict[str, Any]]:
        return self._request("GET", "/zonas") or []

    def list_servicios(
        self, *, zona: int | None = None, incluir_inactivos: bool = True
    ) -> list[dict[str, Any]]:
        activos = self._request(
            "GET", "/servicios", params={"zona": zona, "activo": True}
        ) or []
        if not incluir_inactivos:
            return activos
        try:
            inactivos = self._request(
                "GET", "/servicios", params={"zona": zona, "activo": False}
            ) or []
        except ApiClientError:
            inactivos = []
        merged: dict[int, dict[str, Any]] = {}
        for item in activos + inactivos:
            merged[item["id_servicio"]] = item
        return sorted(merged.values(), key=lambda s: (s.get("zona", ""), s.get("nombre", "")))

    def create_servicio(self, payload: dict[str, Any]) -> dict[str, Any]:
        return self._request("POST", "/servicios", json_body=payload)

    def update_servicio(self, id_servicio: int, payload: dict[str, Any]) -> dict[str, Any]:
        return self._request("PUT", f"/servicios/{id_servicio}", json_body=payload)

    def toggle_servicio_activo(self, id_servicio: int, activo: bool) -> dict[str, Any]:
        return self._request(
            "PATCH", f"/servicios/{id_servicio}/activo", json_body={"activo": activo}
        )

    def get_disponibilidad(
        self, id_servicio: int, fecha: str, id_sala: int | None = None
    ) -> list[dict[str, Any]]:
        return (
            self._request(
                "GET",
                f"/servicios/{id_servicio}/disponibilidad",
                params={"fecha": fecha, "id_sala": id_sala},
            )
            or []
        )

    # --- Clientes ---
    def list_clientes(
        self, *, q: str | None = None, pendiente_registro: bool | None = None
    ) -> list[dict[str, Any]]:
        return (
            self._request(
                "GET",
                "/usuarios",
                params={"q": q, "pendiente_registro": pendiente_registro},
            )
            or []
        )

    def create_cliente_rapido(
        self, *, nombre: str, telefono: str, email: str | None = None
    ) -> dict[str, Any]:
        body: dict[str, Any] = {"nombre": nombre.strip(), "telefono": telefono.strip()}
        if email and email.strip():
            body["email"] = email.strip()
        return self._request("POST", "/usuarios", json_body=body)

    # --- Reservas ---
    def list_reservas(
        self,
        *,
        fecha: str | None = None,
        q: str | None = None,
        id_sala: int | None = None,
        estado: str | None = None,
        incluir_canceladas: bool = True,
    ) -> list[dict[str, Any]]:
        return (
            self._request(
                "GET",
                "/reservas",
                params={
                    "fecha": fecha,
                    "q": q,
                    "id_sala": id_sala,
                    "estado": estado,
                    "incluir_canceladas": incluir_canceladas,
                },
            )
            or []
        )

    def create_reserva(
        self,
        *,
        id_servicio: int,
        inicio: str,
        id_sala: int | None,
        id_usuario: int,
        origen: str,
    ) -> dict[str, Any]:
        body: dict[str, Any] = {
            "id_servicio": id_servicio,
            "inicio": inicio,
            "id_usuario": id_usuario,
            "origen": origen,
        }
        if id_sala is not None:
            body["id_sala"] = id_sala
        return self._request("POST", "/reservas", json_body=body)

    def cambiar_estado_reserva(self, id_reserva: int, estado: str) -> dict[str, Any]:
        return self._request(
            "PATCH", f"/reservas/{id_reserva}/estado", json_body={"estado": estado}
        )

    def cancelar_reserva(self, id_reserva: int, motivo: str) -> dict[str, Any]:
        return self._request(
            "PATCH", f"/reservas/{id_reserva}/cancelar", json_body={"motivo": motivo.strip()}
        )
