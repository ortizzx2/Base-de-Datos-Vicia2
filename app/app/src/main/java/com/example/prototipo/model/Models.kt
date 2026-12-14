package com.example.prototipo.model

object UsuarioRol {
    const val CLIENTE = "CLIENTE"
    const val RECEPCION = "RECEPCION"
    const val ADMIN = "ADMIN"
}

object AsignacionSala {
    const val CLIENTE = "CLIENTE"
    const val AUTOMATICA = "AUTOMATICA"
}

object ReservaEstado {
    const val PENDIENTE = "PENDIENTE"
    const val CONFIRMADA = "CONFIRMADA"
    const val CANCELADA = "CANCELADA"
    const val COMPLETADA = "COMPLETADA"

    fun isCancellable(estado: String): Boolean {
        return estado == PENDIENTE || estado == CONFIRMADA
    }

    fun displayLabel(estado: String): String {
        return when (estado) {
            PENDIENTE -> "Pendiente"
            CONFIRMADA -> "Confirmada"
            COMPLETADA -> "Realizada"
            CANCELADA -> "Cancelada"
            else -> estado
        }
    }
}

object ReservaOrigen {
    const val APP_MOVIL = "APP_MOVIL"
    const val RECEPCION = "RECEPCION"
    const val TELEFONO = "TELEFONO"
}

object ReservaPeriodo {
    const val TODAS = "todas"
    const val FUTURAS = "futuras"
    const val PASADAS = "pasadas"
}
