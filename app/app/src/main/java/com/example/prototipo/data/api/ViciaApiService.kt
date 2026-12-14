package com.example.prototipo.data.api

import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query

interface ViciaApiService {

    // Auth (públicos, sin token)
    @POST("auth/login")
    suspend fun login(@Body request: LoginRequest): Response<LoginResponse>

    @POST("auth/registro")
    suspend fun register(@Body request: RegistroRequest): Response<Usuario>

    // Perfil de usuario
    @GET("usuarios/me")
    suspend fun getMyProfile(): Response<Usuario>

    @PUT("usuarios/me")
    suspend fun updateMyProfile(@Body request: PerfilRequest): Response<Usuario>

    @PUT("usuarios/me/password")
    suspend fun updateMyPassword(@Body request: CambiarPasswordRequest): Response<Unit>

    // Catálogo y disponibilidad
    @GET("zonas")
    suspend fun getZones(): Response<List<Zona>>

    @GET("servicios")
    suspend fun getServices(@Query("zona") zona: Int? = null): Response<List<Servicio>>

    @GET("servicios/{id}")
    suspend fun getServiceDetails(@Path("id") id: Int): Response<Servicio>

    @GET("servicios/{id}/disponibilidad")
    suspend fun getServiceAvailability(
        @Path("id") id: Int,
        @Query("fecha") fecha: String,
        @Query("id_sala") idSala: Int? = null
    ): Response<List<DisponibilidadSala>>

    // Reservas
    @POST("reservas")
    suspend fun createReservation(@Body request: ReservaRequest): Response<Reserva>

    @GET("reservas/mias")
    suspend fun getMyReservations(@Query("periodo") periodo: String = "todas"): Response<List<Reserva>>

    @GET("reservas/{id}")
    suspend fun getReservationDetails(@Path("id") id: Int): Response<Reserva>

    @PATCH("reservas/{id}/cancelar")
    suspend fun cancelReservation(
        @Path("id") id: Int,
        @Body request: CancelarReservaRequest
    ): Response<Reserva>
}
