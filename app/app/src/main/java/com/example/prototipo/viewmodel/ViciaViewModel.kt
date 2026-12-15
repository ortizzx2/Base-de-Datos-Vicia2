package com.example.prototipo.viewmodel

import android.app.Application
import android.util.Log
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.prototipo.data.api.ApiError
import com.example.prototipo.data.api.ApiErrorParser
import com.example.prototipo.data.api.CambiarPasswordRequest
import com.example.prototipo.data.api.CancelarReservaRequest
import com.example.prototipo.data.api.DisponibilidadSala
import com.example.prototipo.data.api.LoginRequest
import com.example.prototipo.data.api.PerfilRequest
import com.example.prototipo.data.api.PhoneUtils
import com.example.prototipo.data.api.RegistroRequest
import com.example.prototipo.data.api.Reserva
import com.example.prototipo.data.api.ReservaRequest
import com.example.prototipo.data.api.RetrofitClient
import com.example.prototipo.data.api.Servicio
import com.example.prototipo.data.api.SessionManager
import com.example.prototipo.data.api.Usuario
import com.example.prototipo.data.api.ViciaApiService
import com.example.prototipo.data.api.Zona
import com.example.prototipo.model.AsignacionSala
import com.example.prototipo.model.ReservaPeriodo
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.Response
import java.io.IOException

class ViciaViewModel(application: Application) : AndroidViewModel(application) {

    private val sessionManager = SessionManager(application)
    private val api: ViciaApiService = RetrofitClient.create(sessionManager)

    val hasActiveSession: Boolean
        get() = sessionManager.hasToken()

    // --- Usuario y Autenticación ---
    private val _currentUser = MutableStateFlow<Usuario?>(null)
    val currentUser: StateFlow<Usuario?> = _currentUser.asStateFlow()

    private val _authLoading = MutableStateFlow(false)
    val authLoading: StateFlow<Boolean> = _authLoading.asStateFlow()

    private val _authError = MutableStateFlow<String?>(null)
    val authError: StateFlow<String?> = _authError.asStateFlow()

    private val _authInfo = MutableStateFlow<String?>(null)
    val authInfo: StateFlow<String?> = _authInfo.asStateFlow()

    private val _sessionExpiredMessage = MutableStateFlow<String?>(null)
    val sessionExpiredMessage: StateFlow<String?> = _sessionExpiredMessage.asStateFlow()

    // --- Perfil y Contraseña ---
    private val _profileLoading = MutableStateFlow(false)
    val profileLoading: StateFlow<Boolean> = _profileLoading.asStateFlow()

    private val _profileError = MutableStateFlow<String?>(null)
    val profileError: StateFlow<String?> = _profileError.asStateFlow()

    private val _profileSuccess = MutableStateFlow<String?>(null)
    val profileSuccess: StateFlow<String?> = _profileSuccess.asStateFlow()

    private val _passwordLoading = MutableStateFlow(false)
    val passwordLoading: StateFlow<Boolean> = _passwordLoading.asStateFlow()

    private val _passwordError = MutableStateFlow<String?>(null)
    val passwordError: StateFlow<String?> = _passwordError.asStateFlow()

    // --- Catálogo y Zonas ---
    private val _zones = MutableStateFlow<List<Zona>>(emptyList())
    val zones: StateFlow<List<Zona>> = _zones.asStateFlow()

    private val _selectedZoneId = MutableStateFlow<Int?>(null)
    val selectedZoneId: StateFlow<Int?> = _selectedZoneId.asStateFlow()

    private val _services = MutableStateFlow<List<Servicio>>(emptyList())
    val services: StateFlow<List<Servicio>> = _services.asStateFlow()

    private val _catalogLoading = MutableStateFlow(false)
    val catalogLoading: StateFlow<Boolean> = _catalogLoading.asStateFlow()

    private val _catalogError = MutableStateFlow<String?>(null)
    val catalogError: StateFlow<String?> = _catalogError.asStateFlow()

    // --- Reserva / Disponibilidad ---
    private val _selectedService = MutableStateFlow<Servicio?>(null)
    val selectedService: StateFlow<Servicio?> = _selectedService.asStateFlow()

    private val _availability = MutableStateFlow<List<DisponibilidadSala>>(emptyList())
    val availability: StateFlow<List<DisponibilidadSala>> = _availability.asStateFlow()

    private val _availabilityLoading = MutableStateFlow(false)
    val availabilityLoading: StateFlow<Boolean> = _availabilityLoading.asStateFlow()

    private val _availabilityError = MutableStateFlow<String?>(null)
    val availabilityError: StateFlow<String?> = _availabilityError.asStateFlow()

    private val _bookingLoading = MutableStateFlow(false)
    val bookingLoading: StateFlow<Boolean> = _bookingLoading.asStateFlow()

    private val _bookingError = MutableStateFlow<String?>(null)
    val bookingError: StateFlow<String?> = _bookingError.asStateFlow()

    private val _lastCreatedReservation = MutableStateFlow<Reserva?>(null)
    val lastCreatedReservation: StateFlow<Reserva?> = _lastCreatedReservation.asStateFlow()

    private val _confirmationLoading = MutableStateFlow(false)
    val confirmationLoading: StateFlow<Boolean> = _confirmationLoading.asStateFlow()

    private val _confirmationError = MutableStateFlow<String?>(null)
    val confirmationError: StateFlow<String?> = _confirmationError.asStateFlow()

    // --- Mis Reservas ---
    private val _reservations = MutableStateFlow<List<Reserva>>(emptyList())
    val reservations: StateFlow<List<Reserva>> = _reservations.asStateFlow()

    private val _selectedPeriodo = MutableStateFlow(ReservaPeriodo.TODAS)
    val selectedPeriodo: StateFlow<String> = _selectedPeriodo.asStateFlow()

    private val _reservationsLoading = MutableStateFlow(false)
    val reservationsLoading: StateFlow<Boolean> = _reservationsLoading.asStateFlow()

    private val _reservationsError = MutableStateFlow<String?>(null)
    val reservationsError: StateFlow<String?> = _reservationsError.asStateFlow()

    private val _cancellingReservationId = MutableStateFlow<Int?>(null)
    val cancellingReservationId: StateFlow<Int?> = _cancellingReservationId.asStateFlow()

    private val _cancelError = MutableStateFlow<String?>(null)
    val cancelError: StateFlow<String?> = _cancelError.asStateFlow()

    private val _cancelSuccess = MutableStateFlow<String?>(null)
    val cancelSuccess: StateFlow<String?> = _cancelSuccess.asStateFlow()

    // Navegación interna de MainScreen (ej. saltar a Mis Reservas tras confirmar)
    private val _pendingMainTab = MutableStateFlow<String?>(null)
    val pendingMainTab: StateFlow<String?> = _pendingMainTab.asStateFlow()

    fun requestMainTab(route: String) {
        _pendingMainTab.value = route
    }

    fun consumePendingMainTab() {
        _pendingMainTab.value = null
    }

    fun clearAuthMessages() {
        _authError.value = null
        _authInfo.value = null
    }

    fun clearSessionExpiredMessage() {
        _sessionExpiredMessage.value = null
    }

    fun clearProfileMessages() {
        _profileError.value = null
        _profileSuccess.value = null
    }

    fun clearPasswordError() {
        _passwordError.value = null
    }

    fun clearBookingError() {
        _bookingError.value = null
    }

    fun clearCancelMessages() {
        _cancelError.value = null
        _cancelSuccess.value = null
    }

    // ==================== AUTH ====================

    fun login(email: String, password: String, onSuccess: () -> Unit) {
        val cleanEmail = email.trim()
        if (cleanEmail.isBlank() || password.isBlank()) {
            _authError.value = "Introduce tu email y contraseña."
            return
        }

        viewModelScope.launch {
            _authLoading.value = true
            _authError.value = null
            _authInfo.value = null
            try {
                val response = api.login(LoginRequest(email = cleanEmail, password = password))
                val body = response.body()
                if (response.isSuccessful && body != null) {
                    sessionManager.saveToken(body.token)
                    _currentUser.value = body.usuario
                    _sessionExpiredMessage.value = null
                    onSuccess()
                } else {
                    val error = ApiErrorParser.parse(response)
                    _authError.value = error.mensaje
                }
            } catch (e: IOException) {
                Log.e(TAG, "login IOException: ${e.javaClass.name}: ${e.message}", e)
                _authError.value = NETWORK_ERROR_MESSAGE
            } catch (e: Exception) {
                Log.e(TAG, "login Exception: ${e.javaClass.name}: ${e.message}", e)
                _authError.value = e.localizedMessage ?: "Error inesperado al iniciar sesión."
            } finally {
                _authLoading.value = false
            }
        }
    }

    fun register(
        nombre: String,
        rawTelefono: String,
        email: String,
        password: String,
        onSuccess: () -> Unit,
        onRequireManualLogin: () -> Unit
    ) {
        val cleanNombre = nombre.trim()
        val cleanEmail = email.trim()
        val normalizedPhone = PhoneUtils.normalize(rawTelefono)

        if (cleanNombre.isBlank()) {
            _authError.value = "El nombre es obligatorio."
            return
        }
        if (!PhoneUtils.isValidE164(normalizedPhone)) {
            _authError.value = "Introduce un teléfono válido (ej. 600123456 o +34600123456)."
            return
        }
        if (cleanEmail.isBlank()) {
            _authError.value = "El email es obligatorio."
            return
        }
        if (password.length < 8) {
            _authError.value = "La contraseña debe tener al menos 8 caracteres."
            return
        }

        viewModelScope.launch {
            _authLoading.value = true
            _authError.value = null
            _authInfo.value = null
            try {
                val registerResponse = api.register(
                    RegistroRequest(
                        nombre = cleanNombre,
                        telefono = normalizedPhone,
                        email = cleanEmail,
                        password = password
                    )
                )
                if (registerResponse.isSuccessful && registerResponse.body() != null) {
                    // POST /auth/registro devuelve 201 Usuario sin token -> login automático
                    val loginResponse = api.login(
                        LoginRequest(email = cleanEmail, password = password)
                    )
                    val loginBody = loginResponse.body()
                    if (loginResponse.isSuccessful && loginBody != null) {
                        sessionManager.saveToken(loginBody.token)
                        _currentUser.value = loginBody.usuario
                        _sessionExpiredMessage.value = null
                        onSuccess()
                    } else {
                        _authInfo.value = "Cuenta registrada correctamente. Inicia sesión para continuar."
                        onRequireManualLogin()
                    }
                } else {
                    val error = ApiErrorParser.parse(registerResponse)
                    _authError.value = error.mensaje
                }
            } catch (e: IOException) {
                Log.e(TAG, "register IOException: ${e.javaClass.name}: ${e.message}", e)
                _authError.value = NETWORK_ERROR_MESSAGE
            } catch (e: Exception) {
                Log.e(TAG, "register Exception: ${e.javaClass.name}: ${e.message}", e)
                _authError.value = e.localizedMessage ?: "Error inesperado al registrarse."
            } finally {
                _authLoading.value = false
            }
        }
    }

    fun logout() {
        clearAllUserData()
        _authError.value = null
        _authInfo.value = null
        _sessionExpiredMessage.value = null
    }

    // ==================== PERFIL ====================

    fun loadMyProfile() {
        viewModelScope.launch {
            _profileLoading.value = true
            _profileError.value = null
            try {
                val response = api.getMyProfile()
                val body = response.body()
                if (response.isSuccessful && body != null) {
                    _currentUser.value = body
                } else {
                    val error = handleProtectedError(response)
                    if (!error.isUnauthorized) {
                        _profileError.value = error.mensaje
                    }
                }
            } catch (e: IOException) {
                Log.e(TAG, "loadMyProfile IOException: ${e.javaClass.name}: ${e.message}", e)
                _profileError.value = NETWORK_ERROR_MESSAGE
            } catch (e: Exception) {
                Log.e(TAG, "loadMyProfile Exception: ${e.javaClass.name}: ${e.message}", e)
                _profileError.value = e.localizedMessage ?: "Error al cargar el perfil."
            } finally {
                _profileLoading.value = false
            }
        }
    }

    fun updateProfile(
        nombre: String,
        rawTelefono: String,
        email: String,
        avatarUrl: String?
    ) {
        val cleanNombre = nombre.trim()
        val cleanEmail = email.trim()
        val normalizedPhone = PhoneUtils.normalize(rawTelefono)
        val cleanAvatar = avatarUrl?.trim()?.ifBlank { null }

        if (cleanNombre.isBlank()) {
            _profileError.value = "El nombre no puede estar vacío."
            return
        }
        if (!PhoneUtils.isValidE164(normalizedPhone)) {
            _profileError.value = "Introduce un teléfono válido en formato E.164 (ej. +34600123456)."
            return
        }
        if (cleanEmail.isBlank()) {
            _profileError.value = "El email es obligatorio."
            return
        }

        viewModelScope.launch {
            _profileLoading.value = true
            _profileError.value = null
            _profileSuccess.value = null
            try {
                val response = api.updateMyProfile(
                    PerfilRequest(
                        nombre = cleanNombre,
                        telefono = normalizedPhone,
                        email = cleanEmail,
                        avatarUrl = cleanAvatar
                    )
                )
                val body = response.body()
                if (response.isSuccessful && body != null) {
                    _currentUser.value = body
                    _profileSuccess.value = "Datos guardados correctamente."
                } else {
                    val error = handleProtectedError(response)
                    if (!error.isUnauthorized) {
                        _profileError.value = error.mensaje
                    }
                }
            } catch (e: IOException) {
                Log.e(TAG, "updateProfile IOException: ${e.javaClass.name}: ${e.message}", e)
                _profileError.value = NETWORK_ERROR_MESSAGE
            } catch (e: Exception) {
                Log.e(TAG, "updateProfile Exception: ${e.javaClass.name}: ${e.message}", e)
                _profileError.value = e.localizedMessage ?: "Error al actualizar el perfil."
            } finally {
                _profileLoading.value = false
            }
        }
    }

    fun changePassword(
        passwordActual: String,
        passwordNueva: String,
        onSuccess: () -> Unit
    ) {
        if (passwordActual.isBlank()) {
            _passwordError.value = "Introduce tu contraseña actual."
            return
        }
        if (passwordNueva.length < 8) {
            _passwordError.value = "La nueva contraseña debe tener al menos 8 caracteres."
            return
        }

        viewModelScope.launch {
            _passwordLoading.value = true
            _passwordError.value = null
            _profileSuccess.value = null
            try {
                // PUT /usuarios/me/password devuelve 204 No Content (Response<Unit>)
                val response = api.updateMyPassword(
                    CambiarPasswordRequest(
                        passwordActual = passwordActual,
                        passwordNueva = passwordNueva
                    )
                )
                if (response.isSuccessful) {
                    _profileSuccess.value = "Contraseña actualizada correctamente."
                    onSuccess()
                } else {
                    val error = handleProtectedError(response)
                    if (!error.isUnauthorized) {
                        _passwordError.value = error.mensaje
                    }
                }
            } catch (e: IOException) {
                Log.e(TAG, "changePassword IOException: ${e.javaClass.name}: ${e.message}", e)
                _passwordError.value = NETWORK_ERROR_MESSAGE
            } catch (e: Exception) {
                Log.e(TAG, "changePassword Exception: ${e.javaClass.name}: ${e.message}", e)
                _passwordError.value = e.localizedMessage ?: "Error al cambiar la contraseña."
            } finally {
                _passwordLoading.value = false
            }
        }
    }

    // ==================== CATÁLOGO Y ZONAS ====================

    fun loadCatalog(zoneId: Int? = _selectedZoneId.value) {
        viewModelScope.launch {
            _catalogLoading.value = true
            _catalogError.value = null
            try {
                if (_zones.value.isEmpty()) {
                    val zonesResp = api.getZones()
                    if (zonesResp.isSuccessful) {
                        _zones.value = zonesResp.body().orEmpty()
                    } else {
                        val error = handleProtectedError(zonesResp)
                        if (error.isUnauthorized) return@launch
                    }
                }

                val servicesResp = api.getServices(zona = zoneId)
                if (servicesResp.isSuccessful) {
                    _services.value = servicesResp.body().orEmpty()
                } else {
                    val error = handleProtectedError(servicesResp)
                    if (!error.isUnauthorized) {
                        _catalogError.value = error.mensaje
                    }
                }
            } catch (e: IOException) {
                Log.e(TAG, "loadCatalog IOException: ${e.javaClass.name}: ${e.message}", e)
                _catalogError.value = NETWORK_ERROR_MESSAGE
            } catch (e: Exception) {
                Log.e(TAG, "loadCatalog Exception: ${e.javaClass.name}: ${e.message}", e)
                _catalogError.value = e.localizedMessage ?: "Error al cargar el catálogo."
            } finally {
                _catalogLoading.value = false
            }
        }
    }

    fun selectZone(zoneId: Int?) {
        _selectedZoneId.value = zoneId
        loadCatalog(zoneId)
    }

    fun selectService(service: Servicio) {
        _selectedService.value = service
        _availability.value = emptyList()
        _availabilityError.value = null
        _bookingError.value = null

        viewModelScope.launch {
            try {
                val detailResp = api.getServiceDetails(service.idServicio)
                val detail = detailResp.body()
                if (detailResp.isSuccessful && detail != null) {
                    _selectedService.value = detail
                } else if (detailResp.code() == 401) {
                    handleProtectedError(detailResp)
                }
            } catch (_: Exception) {
                // Conserva el objeto Servicio ya seleccionado del catálogo
            }
        }
    }

    // ==================== DISPONIBILIDAD Y RESERVAS ====================

    fun loadAvailability(serviceId: Int, fecha: String, idSala: Int? = null) {
        viewModelScope.launch {
            _availabilityLoading.value = true
            _availabilityError.value = null
            try {
                val response = api.getServiceAvailability(
                    id = serviceId,
                    fecha = fecha,
                    idSala = idSala
                )
                if (response.isSuccessful) {
                    _availability.value = response.body().orEmpty()
                } else {
                    val error = handleProtectedError(response)
                    if (!error.isUnauthorized) {
                        _availabilityError.value = error.mensaje
                        _availability.value = emptyList()
                    }
                }
            } catch (e: IOException) {
                Log.e(TAG, "loadAvailability IOException: ${e.javaClass.name}: ${e.message}", e)
                _availabilityError.value = NETWORK_ERROR_MESSAGE
                _availability.value = emptyList()
            } catch (e: Exception) {
                Log.e(TAG, "loadAvailability Exception: ${e.javaClass.name}: ${e.message}", e)
                _availabilityError.value = e.localizedMessage ?: "Error al consultar disponibilidad."
                _availability.value = emptyList()
            } finally {
                _availabilityLoading.value = false
            }
        }
    }

    fun createReservation(
        service: Servicio,
        selectedDate: String,
        inicioIso: String,
        selectedSalaId: Int?,
        onSlotConflictReload: () -> Unit,
        onSuccess: (Reserva) -> Unit
    ) {
        val isAutoSala = service.asignacionSala == AsignacionSala.AUTOMATICA
        val idSalaToSend = if (isAutoSala) null else selectedSalaId

        if (!isAutoSala && idSalaToSend == null) {
            _bookingError.value = "Selecciona una sala antes de confirmar la reserva."
            return
        }

        viewModelScope.launch {
            _bookingLoading.value = true
            _bookingError.value = null
            try {
                val response = api.createReservation(
                    ReservaRequest(
                        idServicio = service.idServicio,
                        inicio = inicioIso,
                        idSala = idSalaToSend
                    )
                )
                val body = response.body()
                if (response.isSuccessful && body != null) {
                    _lastCreatedReservation.value = body
                    _reservations.update { current ->
                        listOf(body) + current.filterNot { it.idReserva == body.idReserva }
                    }
                    onSuccess(body)
                } else {
                    val error = handleProtectedError(response)
                    if (!error.isUnauthorized) {
                        _bookingError.value = error.mensaje
                        if (error.isSlotTaken) {
                            onSlotConflictReload()
                            loadAvailability(
                                serviceId = service.idServicio,
                                fecha = selectedDate,
                                idSala = null
                            )
                        }
                    }
                }
            } catch (e: IOException) {
                Log.e(TAG, "createReservation IOException: ${e.javaClass.name}: ${e.message}", e)
                _bookingError.value = NETWORK_ERROR_MESSAGE
            } catch (e: Exception) {
                Log.e(TAG, "createReservation Exception: ${e.javaClass.name}: ${e.message}", e)
                _bookingError.value = e.localizedMessage ?: "Error al crear la reserva."
            } finally {
                _bookingLoading.value = false
            }
        }
    }

    fun loadReservationDetails(reservationId: Int) {
        val cached = _lastCreatedReservation.value?.takeIf { it.idReserva == reservationId }
            ?: _reservations.value.find { it.idReserva == reservationId }
        if (cached != null) {
            _lastCreatedReservation.value = cached
        }

        viewModelScope.launch {
            _confirmationLoading.value = cached == null
            _confirmationError.value = null
            try {
                val response = api.getReservationDetails(reservationId)
                val body = response.body()
                if (response.isSuccessful && body != null) {
                    _lastCreatedReservation.value = body
                    _reservations.update { current ->
                        if (current.any { it.idReserva == body.idReserva }) {
                            current.map { if (it.idReserva == body.idReserva) body else it }
                        } else {
                            current
                        }
                    }
                } else {
                    val error = handleProtectedError(response)
                    if (!error.isUnauthorized && cached == null) {
                        _confirmationError.value = error.mensaje
                    }
                }
            } catch (e: IOException) {
                Log.e(TAG, "loadReservationDetails IOException: ${e.javaClass.name}: ${e.message}", e)
                if (cached == null) {
                    _confirmationError.value = NETWORK_ERROR_MESSAGE
                }
            } catch (e: Exception) {
                Log.e(TAG, "loadReservationDetails Exception: ${e.javaClass.name}: ${e.message}", e)
                if (cached == null) {
                    _confirmationError.value = e.localizedMessage ?: "Error al cargar la reserva."
                }
            } finally {
                _confirmationLoading.value = false
            }
        }
    }

    // ==================== MIS RESERVAS ====================

    fun loadReservations(periodo: String = _selectedPeriodo.value) {
        _selectedPeriodo.value = periodo
        viewModelScope.launch {
            _reservationsLoading.value = true
            _reservationsError.value = null
            try {
                val response = api.getMyReservations(periodo = periodo)
                if (response.isSuccessful) {
                    _reservations.value = response.body().orEmpty()
                } else {
                    val error = handleProtectedError(response)
                    if (!error.isUnauthorized) {
                        _reservationsError.value = error.mensaje
                    }
                }
            } catch (e: IOException) {
                Log.e(TAG, "loadReservations IOException: ${e.javaClass.name}: ${e.message}", e)
                _reservationsError.value = NETWORK_ERROR_MESSAGE
            } catch (e: Exception) {
                Log.e(TAG, "loadReservations Exception: ${e.javaClass.name}: ${e.message}", e)
                _reservationsError.value = e.localizedMessage ?: "Error al cargar tus reservas."
            } finally {
                _reservationsLoading.value = false
            }
        }
    }

    fun cancelReservation(reservationId: Int, motivo: String?) {
        viewModelScope.launch {
            _cancellingReservationId.value = reservationId
            _cancelError.value = null
            _cancelSuccess.value = null
            try {
                val cleanMotivo = motivo?.trim()?.ifBlank { null }
                val response = api.cancelReservation(
                    id = reservationId,
                    request = CancelarReservaRequest(motivo = cleanMotivo)
                )
                val updated = response.body()
                if (response.isSuccessful && updated != null) {
                    _reservations.update { list ->
                        list.map { if (it.idReserva == updated.idReserva) updated else it }
                    }
                    if (_lastCreatedReservation.value?.idReserva == updated.idReserva) {
                        _lastCreatedReservation.value = updated
                    }
                    _cancelSuccess.value = "Reserva ${updated.codigoRef} cancelada correctamente."
                } else {
                    val error = handleProtectedError(response)
                    if (!error.isUnauthorized) {
                        // Incluye manejo explícito de 409 PLAZO_CANCELACION_VENCIDO mostrando el mensaje del servidor
                        _cancelError.value = error.mensaje
                    }
                }
            } catch (e: IOException) {
                Log.e(TAG, "cancelReservation IOException: ${e.javaClass.name}: ${e.message}", e)
                _cancelError.value = NETWORK_ERROR_MESSAGE
            } catch (e: Exception) {
                Log.e(TAG, "cancelReservation Exception: ${e.javaClass.name}: ${e.message}", e)
                _cancelError.value = e.localizedMessage ?: "Error al cancelar la reserva."
            } finally {
                _cancellingReservationId.value = null
            }
        }
    }

    // ==================== GESTIÓN DE ERRORES / 401 ====================

    private fun handleProtectedError(response: Response<*>): ApiError {
        val error = ApiErrorParser.parse(response)
        if (error.isUnauthorized) {
            clearAllUserData()
            _sessionExpiredMessage.value = error.mensaje
        }
        return error
    }

    private fun clearAllUserData() {
        sessionManager.clearSession()
        _currentUser.value = null
        _zones.value = emptyList()
        _selectedZoneId.value = null
        _services.value = emptyList()
        _selectedService.value = null
        _availability.value = emptyList()
        _reservations.value = emptyList()
        _lastCreatedReservation.value = null
        _profileError.value = null
        _profileSuccess.value = null
        _passwordError.value = null
        _catalogError.value = null
        _availabilityError.value = null
        _bookingError.value = null
        _reservationsError.value = null
        _cancelError.value = null
        _cancelSuccess.value = null
    }

    companion object {
        private const val TAG = "ViciaNetwork"
        private const val NETWORK_ERROR_MESSAGE =
            "No se pudo conectar con el servidor. Comprueba tu conexión y que la API esté activa."
    }
}
