package com.example.prototipo.model

data class Experience(
    val id: String,
    val title: String,
    val description: String,
    val durationMin: Int,
    val price: Double
)

data class Reservation(
    val id: String,
    val experience: Experience,
    val date: String,
    val time: String,
    val reference: String,
    val status: ReservationStatus
)

enum class ReservationStatus {
    CONFIRMED, COMPLETED, CANCELLED
}

data class User(
    val name: String,
    val email: String,
    val phone: String
)
