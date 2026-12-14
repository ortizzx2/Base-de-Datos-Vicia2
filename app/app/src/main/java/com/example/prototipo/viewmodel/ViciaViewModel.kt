package com.example.prototipo.viewmodel

import androidx.lifecycle.ViewModel
import com.example.prototipo.model.Experience
import com.example.prototipo.model.Reservation
import com.example.prototipo.model.ReservationStatus
import com.example.prototipo.model.User
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.util.UUID

class ViciaViewModel : ViewModel() {

    // Mock Data for Experiences
    val experiences = listOf(
        Experience("1", "Arena VR Full-Body", "Gafas inalámbricas + sensores - 4 jugadores", 60, 28.0),
        Experience("2", "Cockpit SimRacing Pro", "Volante Direct Drive y pedales", 30, 15.0)
    )

    // User State
    private val _currentUser = MutableStateFlow<User?>(null)
    val currentUser: StateFlow<User?> = _currentUser.asStateFlow()

    // Reservations State
    private val _reservations = MutableStateFlow<List<Reservation>>(
        listOf(
            Reservation(
                "res_1",
                experiences[1], // SimRacing Pro
                "12 Oct",
                "18:00h",
                "#VC2-100",
                ReservationStatus.COMPLETED
            ),
            Reservation(
                "res_2",
                experiences[0], // Arena VR
                "02 Oct",
                "16:00h",
                "#VC2-101",
                ReservationStatus.CANCELLED
            )
        )
    )
    val reservations: StateFlow<List<Reservation>> = _reservations.asStateFlow()

    // Booking flow state
    var selectedExperience: Experience? = null

    fun login(email: String) {
        _currentUser.value = User(
            name = "Nil Rivera", // mock name
            email = email,
            phone = "600 123 456" // mock phone
        )
    }

    fun register(name: String, email: String) {
        _currentUser.value = User(
            name = name,
            email = email,
            phone = ""
        )
    }

    fun logout() {
        _currentUser.value = null
    }

    fun updateProfile(name: String, phone: String) {
        _currentUser.update { current ->
            current?.copy(name = name, phone = phone)
        }
    }

    fun addReservation(experience: Experience, date: String, time: String): Reservation {
        val newReservation = Reservation(
            id = UUID.randomUUID().toString(),
            experience = experience,
            date = date, // normally we'd use a real Date object, using string for prototype
            time = time,
            reference = "#VC2-${(100..999).random()}", // random ref
            status = ReservationStatus.CONFIRMED
        )
        _reservations.update { currentList ->
            listOf(newReservation) + currentList // Add to top
        }
        return newReservation
    }

    fun cancelReservation(reservationId: String) {
        _reservations.update { currentList ->
            currentList.map {
                if (it.id == reservationId) it.copy(status = ReservationStatus.CANCELLED) else it
            }
        }
    }
}