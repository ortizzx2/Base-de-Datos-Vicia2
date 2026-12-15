package com.example.prototipo.data.api

import android.util.Log
import com.google.gson.GsonBuilder
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.io.IOException
import java.util.concurrent.TimeUnit

object RetrofitClient {
    private const val TAG = "ViciaNetwork"

    // URL base para desarrollo local en emulador Android (10.0.2.2 apunta al localhost del equipo)
    const val BASE_URL = "http://10.0.2.2:3000/api/v1/"

    private val PUBLIC_PATHS = setOf(
        "/api/v1/auth/login",
        "/api/v1/auth/registro",
    )

    fun create(sessionManager: SessionManager): ViciaApiService {
        val authInterceptor = Interceptor { chain ->
            val originalRequest = chain.request()
            val path = originalRequest.url().encodedPath()
            val isPublicEndpoint = originalRequest.method().equals("POST", ignoreCase = true) &&
                PUBLIC_PATHS.any { path.endsWith(it) }

            val requestBuilder = originalRequest.newBuilder()
                .header("Accept", "application/json")

            if (!isPublicEndpoint) {
                val token = sessionManager.getToken()
                if (!token.isNullOrBlank()) {
                    requestBuilder.header("Authorization", "Bearer $token")
                }
            }

            val finalRequest = requestBuilder.build()
            Log.d(TAG, "--> ${finalRequest.method()} ${finalRequest.url()}")
            try {
                val response = chain.proceed(finalRequest)
                Log.d(TAG, "<-- ${response.code()} ${finalRequest.method()} ${finalRequest.url()}")
                response
            } catch (e: IOException) {
                Log.e(
                    TAG,
                    "Network IOException on ${finalRequest.method()} ${finalRequest.url()}: ${e.javaClass.name}: ${e.message}",
                    e
                )
                throw e
            }
        }

        val okHttpClient = OkHttpClient.Builder()
            .addInterceptor(authInterceptor)
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .writeTimeout(15, TimeUnit.SECONDS)
            .build()

        val gson = GsonBuilder()
            .serializeNulls()
            .create()

        val retrofit = Retrofit.Builder()
            .baseUrl(BASE_URL)
            .client(okHttpClient)
            .addConverterFactory(GsonConverterFactory.create(gson))
            .build()

        return retrofit.create(ViciaApiService::class.java)
    }
}
