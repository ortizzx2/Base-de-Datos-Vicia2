package com.example.prototipo.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.prototipo.model.Reservation
import com.example.prototipo.model.ReservationStatus
import com.example.prototipo.viewmodel.ViciaViewModel

@Composable
fun MyReservationsScreen(viewModel: ViciaViewModel) {
    val reservations by viewModel.reservations.collectAsState()

    val nextReservation = reservations.firstOrNull { it.status == ReservationStatus.CONFIRMED }
    val history = reservations.filter { it.status != ReservationStatus.CONFIRMED }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF9F9F9))
            .padding(16.dp)
    ) {
        Text("Mis reservas", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = Color.Black)
        Text("Tu próxima cita y el historial", fontSize = 14.sp, color = Color.Gray)

        Spacer(modifier = Modifier.height(24.dp))

        if (nextReservation != null) {
            NextReservationCard(
                reservation = nextReservation,
                onCancel = { viewModel.cancelReservation(nextReservation.id) }
            )
            Spacer(modifier = Modifier.height(24.dp))
        }

        Text("Historial de servicios", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Color.Black)
        Spacer(modifier = Modifier.height(16.dp))

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(history) { reservation ->
                HistoryReservationCard(reservation)
            }
        }
    }
}

@Composable
fun NextReservationCard(reservation: Reservation, onCancel: () -> Unit) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, Color(0xFF6200EA).copy(alpha = 0.5f), RoundedCornerShape(16.dp)),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("PRÓXIMA CITA", color = Color(0xFF6200EA), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Surface(
                    color = Color(0xFFE8E0FF),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("Confirmada", color = Color(0xFF6200EA), fontSize = 12.sp, modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp))
                }
            }
            Spacer(modifier = Modifier.height(16.dp))
            Text(reservation.experience.title, fontWeight = FontWeight.Bold, fontSize = 20.sp, color = Color.Black)
            Text("Martes ${reservation.date} - ${reservation.time}", color = Color.DarkGray, fontSize = 14.sp)
            Spacer(modifier = Modifier.height(8.dp))
            Text("Referencia ${reservation.reference}", color = Color.Gray, fontSize = 12.sp)

            Spacer(modifier = Modifier.height(16.dp))

            OutlinedButton(
                onClick = onCancel,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
                shape = RoundedCornerShape(12.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, Color.Red)
            ) {
                Text("Cancelar reserva", color = Color.Red, fontSize = 16.sp)
            }
        }
    }
}

@Composable
fun HistoryReservationCard(reservation: Reservation) {
    val statusColor = if (reservation.status == ReservationStatus.COMPLETED) Color.Gray else Color.Red
    val statusBg = if (reservation.status == ReservationStatus.COMPLETED) Color(0xFFF0F0F0) else Color(0xFFFFEBEE)
    val statusText = if (reservation.status == ReservationStatus.COMPLETED) "Realizada" else "Cancelada"

    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        shape = RoundedCornerShape(12.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(reservation.experience.title, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = Color.Black)
                Text(reservation.date, color = Color.Gray, fontSize = 12.sp)
            }
            Surface(
                color = statusBg,
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(statusText, color = statusColor, fontSize = 12.sp, modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp))
            }
        }
    }
}
