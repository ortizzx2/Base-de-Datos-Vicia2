package com.example.prototipo.data.api

import android.content.Context
import android.content.SharedPreferences

class SessionManager(context: Context) {

    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    @Volatile
    private var cachedToken: String? = prefs.getString(KEY_TOKEN, null)

    fun saveToken(token: String) {
        cachedToken = token
        prefs.edit().putString(KEY_TOKEN, token).apply()
    }

    fun getToken(): String? {
        return cachedToken
    }

    fun hasToken(): Boolean {
        return !cachedToken.isNullOrBlank()
    }

    fun clearSession() {
        cachedToken = null
        prefs.edit().remove(KEY_TOKEN).apply()
    }

    companion object {
        private const val PREFS_NAME = "vicia2_session"
        private const val KEY_TOKEN = "jwt_token"
    }
}
