package com.example.prototipo.data.api

import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory

object RetrofitClient {
    // Apunta al servidor local, por defecto si usas el emulador suele ser 10.0.2.2 en lugar de localhost
    private const val BASE_URL = "http://10.0.2.2:3000/api/v1/"

    val instance: ViciaApiService by lazy {
        val retrofit = Retrofit.Builder()
            .baseUrl(BASE_URL)
            .addConverterFactory(GsonConverterFactory.create())
            .build()

        retrofit.create(ViciaApiService::class.java)
    }
}
