package com.example.prototipo.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.prototipo.data.api.DateTimeUtils
import com.example.prototipo.data.api.Reserva
import com.example.prototipo.model.ReservaEstado
import com.example.prototipo.model.ReservaPeriodo
import com.example.prototipo.viewmodel.ViciaViewModel

@Composable
fun MyReservationsScreen(viewModel: ViciaViewModel) {
    val reservations by viewModel.reservations.collectAsState()
    val selectedPeriodo by viewModel.selectedPeriodo.collectAsState()
    val isLoading by viewModel.reservationsLoading.collectAsState()
    val errorMessage by viewModel.reservationsError.collectAsState()
    val cancellingId by viewModel.cancellingReservationId.collectAsState()
    val cancelError by viewModel.cancelError.collectAsState()
    val cancelSuccess by viewModel.cancelSuccess.collectAsState()

    var reservationToCancel by remember { mutableStateOf<Reserva?>(null) }

    LaunchedEffect(Unit) {
        viewModel.loadReservations()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF9F9F9))
            .padding(16.dp)
    ) {
        Text("Mis reservas", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = Color.Black)
        Text("Consulta tus citas y gestiona cancelaciones", fontSize = 14.sp, color = Color.Gray)

        Spacer(modifier = Modifier.height(14.dp))

        // Filtro por periodo (todas | futuras | pasadas)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            PeriodoChip("Todas", selectedPeriodo == ReservaPeriodo.TODAS) {
                viewModel.loadReservations(ReservaPeriodo.TODAS)
            }
            PeriodoChip("Futuras", selectedPeriodo == ReservaPeriodo.FUTURAS) {
                viewModel.loadReservations(ReservaPeriodo.FUTURAS)
            }
            PeriodoChip("Pasadas", selectedPeriodo == ReservaPeriodo.PASADAS) {
                viewModel.loadReservations(ReservaPeriodo.PASADAS)
            }
        }

        if (!cancelSuccess.isNullOrBlank()) {
            Spacer(modifier = Modifier.height(12.dp))
            Surface(
                color = Color(0xFFE8F5E9),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = cancelSuccess!!,
                    color = Color(0xFF2E7D32),
                    fontSize = 13.sp,
                    modifier = Modifier.padding(12.dp)
                )
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        when {
            isLoading && reservations.isEmpty() -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = Color(0xFF6200EA))
                }
            }

            !errorMessage.isNullOrBlank() && reservations.isEmpty() -> {
                Column(
                    modifier = Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(errorMessage!!, color = Color(0xFFC62828), fontSize = 14.sp)
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = { viewModel.loadReservations(selectedPeriodo) },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF6200EA))
                    ) {
                        Text("Reintentar", color = Color.White)
                    }
                }
            }

            reservations.isEmpty() -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text(
                        "No tienes reservas en este periodo.",
                        color = Color.Gray,
                        fontSize = 14.sp
                    )
                }
            }

            else -> {
                if (isLoading) {
                    LinearProgressIndicator(
                        color = Color(0xFF6200EA),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(bottom = 8.dp)
                    )
                }

                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    contentPadding = PaddingValues(bottom = 16.dp)
                ) {
                    items(reservations, key = { it.idReserva }) { reservation ->
                        ReservationItemCard(
                            reservation = reservation,
                            isCancelling = cancellingId == reservation.idReserva,
                            onRequestCancel = {
                                viewModel.clearCancelMessages()
                                reservationToCancel = reservation
                            }
                        )
                    }
                }
            }
        }
    }

    // Diálogo de confirmación de cancelación con motivo opcional
    reservationToCancel?.let { target ->
        CancelReservationDialog(
            reservation = target,
            onDismiss = { reservationToCancel = null },
            onConfirm = { motivo ->
                reservationToCancel = null
                viewModel.cancelReservation(target.idReserva, motivo)
            }
        )
    }

    // Diálogo explícito para errores de cancelación (incluye 409 PLAZO_CANCELACION_VENCIDO)
    if (!cancelError.isNullOrBlank()) {
        AlertDialog(
            onDismissRequest = { viewModel.clearCancelMessages() },
            title = { Text("No se pudo cancelar", fontWeight = FontWeight.Bold) },
            text = { Text(cancelError!!) },
            confirmButton = {
                Button(
                    onClick = { viewModel.clearCancelMessages() },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF6200EA))
                ) {
                    Text("Entendido", color = Color.White)
                }
            }
        )
    }
}

@Composable
private fun PeriodoChip(label: String, selected: Boolean, onClick: () -> Unit) {
    FilterChip(
        selected = selected,
        onClick = onClick,
        label = { Text(label) },
        colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = Color(0xFF6200EA),
            selectedLabelColor = Color.White
        )
    )
}

@Composable
private fun ReservationItemCard(
    reservation: Reserva,
    isCancelling: Boolean,
    onRequestCancel: () -> Unit
) {
    val canCancel = ReservaEstado.isCancellable(reservation.estado)
    val (badgeBg, badgeColor) = when (reservation.estado) {
        ReservaEstado.PENDIENTE -> Color(0xFFFFF3E0) to Color(0xFFE65100)
        ReservaEstado.CONFIRMADA -> Color(0xFFE8E0FF) to Color(0xFF6200EA)
        ReservaEstado.COMPLETADA -> Color(0xFFF0F0F0) to Color(0xFF616161)
        ReservaEstado.CANCELADA -> Color(0xFFFFEBEE) to Color(0xFFC62828)
        else -> Color(0xFFF0F0F0) to Color.DarkGray
    }

    val cardModifier = if (canCancel) {
        Modifier
            .fillMaxWidth()
            .border(1.dp, Color(0xFF6200EA).copy(alpha = 0.35f), RoundedCornerShape(16.dp))
    } else {
        Modifier.fillMaxWidth()
    }

    Card(
        modifier = cardModifier,
        colors = CardDefaults.cardColors(containerColor = Color.White),
        shape = RoundedCornerShape(16.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Ref. ${reservation.codigoRef}",
                    color = Color(0xFF6200EA),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
                Surface(
                    color = badgeBg,
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(
                        text = ReservaEstado.displayLabel(reservation.estado),
                        color = badgeColor,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = reservation.servicio.nombre,
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                color = Color.Black
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = DateTimeUtils.formatFullDateTime(reservation.inicio, reservation.fin),
                color = Color.DarkGray,
                fontSize = 14.sp
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Sala: ${reservation.sala.nombre} · ${reservation.duracionAplicadaMin} min · ${DateTimeUtils.formatPrice(reservation.precioAplicado)}",
                color = Color.Gray,
                fontSize = 12.sp
            )

            if (reservation.estado == ReservaEstado.CANCELADA && !reservation.motivoCancelacion.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "Motivo: ${reservation.motivoCancelacion}",
                    color = Color(0xFFC62828),
                    fontSize = 12.sp
                )
            }

            if (canCancel) {
                Spacer(modifier = Modifier.height(14.dp))
                OutlinedButton(
                    onClick = onRequestCancel,
                    enabled = !isCancelling,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(44.dp),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, Color.Red)
                ) {
                    if (isCancelling) {
                        CircularProgressIndicator(
                            color = Color.Red,
                            strokeWidth = 2.dp,
                            modifier = Modifier.size(18.dp)
                        )
                    } else {
                        Text("Cancelar reserva", color = Color.Red, fontSize = 14.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun CancelReservationDialog(
    reservation: Reserva,
    onDismiss: () -> Unit,
    onConfirm: (String?) -> Unit
) {
    var motivo by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Cancelar reserva", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    "¿Seguro que quieres cancelar ${reservation.servicio.nombre} (${reservation.codigoRef})?",
                    fontSize = 14.sp
                )
                OutlinedTextField(
                    value = motivo,
                    onValueChange = { motivo = it },
                    label = { Text("Motivo (opcional)") },
                    modifier = Modifier.fillMaxWidth(),
                    maxLines = 3
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(motivo.trim().ifBlank { null }) },
                colors = ButtonDefaults.buttonColors(containerColor = Color.Red)
            ) {
                Text("Sí, cancelar", color = Color.White)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Volver")
            }
        }
    )
}
