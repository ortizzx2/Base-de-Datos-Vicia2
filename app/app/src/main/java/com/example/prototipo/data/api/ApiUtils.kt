package com.example.prototipo.data.api

import com.google.gson.Gson
import retrofit2.Response
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

data class ApiError(
    val httpCode: Int,
    val codigo: String?,
    val mensaje: String
) {
    val isUnauthorized: Boolean get() = httpCode == 401
    val isSlotTaken: Boolean get() = httpCode == 409 && codigo == ErrorCodes.FRANJA_OCUPADA
    val isCancelWindowExpired: Boolean get() = httpCode == 409 && codigo == ErrorCodes.PLAZO_CANCELACION_VENCIDO
}

object ErrorCodes {
    const val FRANJA_OCUPADA = "FRANJA_OCUPADA"
    const val PLAZO_CANCELACION_VENCIDO = "PLAZO_CANCELACION_VENCIDO"
}

object ApiErrorParser {
    private val gson = Gson()

    fun parse(response: Response<*>): ApiError {
        val code = response.code()
        val rawBody = try {
            response.errorBody()?.string()
        } catch (_: Exception) {
            null
        }

        if (!rawBody.isNullOrBlank()) {
            try {
                val parsed = gson.fromJson(rawBody, ErrorResponse::class.java)
                val parsedMessage: String? = parsed?.mensaje
                if (!parsedMessage.isNullOrBlank()) {
                    return ApiError(
                        httpCode = code,
                        codigo = parsed.codigo,
                        mensaje = parsedMessage
                    )
                }
            } catch (_: Exception) {
                // Fall through to default HTTP error message
            }
        }

        val fallback = when (code) {
            400 -> "Los datos enviados no son válidos."
            401 -> "Tu sesión ha expirado. Inicia sesión de nuevo."
            403 -> "No tienes permisos para realizar esta acción."
            404 -> "No se ha encontrado el recurso solicitado."
            409 -> "Conflicto al procesar la solicitud."
            else -> "Error del servidor ($code). Inténtalo de nuevo."
        }
        return ApiError(httpCode = code, codigo = null, mensaje = fallback)
    }
}

object PhoneUtils {
    private val NINE_DIGITS_REGEX = Regex("^[0-9]{9}$")
    private val E164_REGEX = Regex("^\\+[1-9][0-9]{7,14}$")

    /**
     * Normaliza un número de teléfono a formato E.164.
     * Si el usuario introduce 9 dígitos españoles sin prefijo, añade automáticamente "+34".
     */
    fun normalize(rawPhone: String): String {
        val cleaned = rawPhone.trim().replace(Regex("[\\s\\-().]"), "")
        return when {
            NINE_DIGITS_REGEX.matches(cleaned) -> "+34$cleaned"
            cleaned.startsWith("00") && cleaned.length > 2 -> "+${cleaned.substring(2)}"
            else -> cleaned
        }
    }

    fun isValidE164(phone: String): Boolean {
        return E164_REGEX.matches(phone)
    }
}

data class DateOption(
    val apiDate: String,      // YYYY-MM-DD
    val dayOfWeek: String,    // Lun, Mar, Mié...
    val dayNumber: String,    // 27
    val monthShort: String    // nov
)

object DateTimeUtils {
    private val madridTimeZone: TimeZone = TimeZone.getTimeZone("Europe/Madrid")
    private val spanishLocale: Locale = Locale.forLanguageTag("es-ES")

    fun getUpcomingDates(count: Int = 14): List<DateOption> {
        val calendar = Calendar.getInstance(madridTimeZone, spanishLocale)
        val apiFormat = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
            timeZone = madridTimeZone
        }
        val dayOfWeekFormat = SimpleDateFormat("EEE", spanishLocale).apply {
            timeZone = madridTimeZone
        }
        val dayNumFormat = SimpleDateFormat("dd", spanishLocale).apply {
            timeZone = madridTimeZone
        }
        val monthFormat = SimpleDateFormat("MMM", spanishLocale).apply {
            timeZone = madridTimeZone
        }

        val result = mutableListOf<DateOption>()
        repeat(count) {
            val date = calendar.time
            val dow = dayOfWeekFormat.format(date)
                .replace(".", "")
                .replaceFirstChar { it.uppercase(spanishLocale) }
            val month = monthFormat.format(date).replace(".", "")
            result.add(
                DateOption(
                    apiDate = apiFormat.format(date),
                    dayOfWeek = dow,
                    dayNumber = dayNumFormat.format(date),
                    monthShort = month
                )
            )
            calendar.add(Calendar.DAY_OF_MONTH, 1)
        }
        return result
    }

    /**
     * Extrae "HH:mm" directamente del string ISO 8601 devuelto por el servidor
     * (ej. "2026-11-27T18:00:00+01:00" -> "18:00").
     */
    fun extractTime(isoDateTime: String): String {
        val tIndex = isoDateTime.indexOf('T')
        if (tIndex != -1 && isoDateTime.length >= tIndex + 6) {
            return isoDateTime.substring(tIndex + 1, tIndex + 6)
        }
        return isoDateTime
    }

    fun formatTimeRange(inicioIso: String, finIso: String): String {
        return "${extractTime(inicioIso)} - ${extractTime(finIso)}"
    }

    /**
     * Formatea una fecha/hora ISO 8601 a formato legible en español
     * (ej. "Vie 27 nov · 18:00 - 19:00").
     */
    fun formatFullDateTime(inicioIso: String, finIso: String? = null): String {
        val datePart = inicioIso.substringBefore('T')
        val formattedDate = formatApiDateReadable(datePart)
        val timePart = if (!finIso.isNullOrBlank()) {
            formatTimeRange(inicioIso, finIso)
        } else {
            "${extractTime(inicioIso)}h"
        }
        return "$formattedDate · $timePart"
    }

    fun formatApiDateReadable(apiDate: String): String {
        return try {
            val parser = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
                timeZone = madridTimeZone
            }
            val parsed = parser.parse(apiDate) ?: return apiDate
            val formatter = SimpleDateFormat("EEE d MMM", spanishLocale).apply {
                timeZone = madridTimeZone
            }
            formatter.format(parsed)
                .replace(".", "")
                .replaceFirstChar { it.uppercase(spanishLocale) }
        } catch (_: Exception) {
            apiDate
        }
    }

    fun formatPrice(price: Double): String {
        return if (price % 1.0 == 0.0) {
            "${price.toInt()} €"
        } else {
            String.format(spanishLocale, "%.2f €", price)
        }
    }
}
