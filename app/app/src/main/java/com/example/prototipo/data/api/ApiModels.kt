package com.example.prototipo.data.api

import com.google.gson.annotations.SerializedName

data class ErrorResponse(
    @SerializedName("codigo") val codigo: String?,
    @SerializedName("mensaje") val mensaje: String?
)

data class LoginRequest(
    @SerializedName("email") val email: String,
    @SerializedName("password") val password: String
)

data class LoginResponse(
    @SerializedName("token") val token: String,
    @SerializedName("usuario") val usuario: Usuario
)

data class RegistroRequest(
    @SerializedName("nombre") val nombre: String,
    @SerializedName("telefono") val telefono: String,
    @SerializedName("email") val email: String,
    @SerializedName("password") val password: String
)

data class Usuario(
    @SerializedName("id_usuario") val idUsuario: Int,
    @SerializedName("rol") val rol: String,
    @SerializedName("nombre") val nombre: String,
    @SerializedName("email") val email: String?,
    @SerializedName("telefono") val telefono: String,
    @SerializedName("avatar_url") val avatarUrl: String?,
    @SerializedName("activo") val activo: Boolean,
    @SerializedName("fecha_alta") val fechaAlta: String,
    @SerializedName("pendiente_registro") val pendienteRegistro: Boolean
)

data class PerfilRequest(
    @SerializedName("nombre") val nombre: String,
    @SerializedName("telefono") val telefono: String,
    @SerializedName("email") val email: String,
    @SerializedName("avatar_url") val avatarUrl: String?
)

data class CambiarPasswordRequest(
    @SerializedName("password_actual") val passwordActual: String,
    @SerializedName("password_nueva") val passwordNueva: String
)

data class Zona(
    @SerializedName("id_zona") val idZona: Int,
    @SerializedName("nombre") val nombre: String
)

data class ServicioSala(
    @SerializedName("id_sala") val idSala: Int,
    @SerializedName("nombre") val nombre: String
)

data class Servicio(
    @SerializedName("id_servicio") val idServicio: Int,
    @SerializedName("id_zona") val idZona: Int,
    @SerializedName("zona") val zona: String,
    @SerializedName("nombre") val nombre: String,
    @SerializedName("descripcion") val descripcion: String?,
    @SerializedName("duracion_min") val duracionMin: Int,
    @SerializedName("precio_orientativo") val precioOrientativo: Double,
    @SerializedName("activo") val activo: Boolean,
    @SerializedName("asignacion_sala") val asignacionSala: String,
    @SerializedName("salas") val salas: List<ServicioSala>
)

data class Franja(
    @SerializedName("inicio") val inicio: String,
    @SerializedName("fin") val fin: String,
    @SerializedName("libre") val libre: Boolean,
    @SerializedName("ocupada_por") val ocupadaPor: String?
)

data class DisponibilidadSala(
    @SerializedName("id_sala") val idSala: Int,
    @SerializedName("sala") val sala: String,
    @SerializedName("franjas") val franjas: List<Franja>
)

data class ReservaRequest(
    @SerializedName("id_servicio") val idServicio: Int,
    @SerializedName("inicio") val inicio: String,
    @SerializedName("id_sala") val idSala: Int? = null
)

data class ReservaCliente(
    @SerializedName("id_usuario") val idUsuario: Int,
    @SerializedName("nombre") val nombre: String,
    @SerializedName("telefono") val telefono: String,
    @SerializedName("pendiente_registro") val pendienteRegistro: Boolean
)

data class ReservaSala(
    @SerializedName("id_sala") val idSala: Int,
    @SerializedName("nombre") val nombre: String
)

data class ReservaServicio(
    @SerializedName("id_servicio") val idServicio: Int,
    @SerializedName("nombre") val nombre: String
)

data class Reserva(
    @SerializedName("id_reserva") val idReserva: Int,
    @SerializedName("codigo_ref") val codigoRef: String,
    @SerializedName("cliente") val cliente: ReservaCliente,
    @SerializedName("sala") val sala: ReservaSala,
    @SerializedName("servicio") val servicio: ReservaServicio,
    @SerializedName("estado") val estado: String,
    @SerializedName("origen") val origen: String,
    @SerializedName("inicio") val inicio: String,
    @SerializedName("fin") val fin: String,
    @SerializedName("duracion_aplicada_min") val duracionAplicadaMin: Int,
    @SerializedName("precio_aplicado") val precioAplicado: Double,
    @SerializedName("fecha_creacion") val fechaCreacion: String,
    @SerializedName("cancelada_en") val canceladaEn: String?,
    @SerializedName("cancelada_por") val canceladaPor: Int?,
    @SerializedName("motivo_cancelacion") val motivoCancelacion: String?
)

data class CancelarReservaRequest(
    @SerializedName("motivo") val motivo: String? = null
)
