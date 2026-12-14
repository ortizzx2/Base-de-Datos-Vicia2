package com.example.prototipo.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.prototipo.data.api.DateTimeUtils
import com.example.prototipo.model.ReservaEstado
import com.example.prototipo.viewmodel.ViciaViewModel

@Composable
fun ConfirmationScreen(
    viewModel: ViciaViewModel,
    reservationId: Int,
    onGoToReservations: () -> Unit
) {
    val reservation by viewModel.lastCreatedReservation.collectAsState()
    val isLoading by viewModel.confirmationLoading.collectAsState()
    val errorMessage by viewModel.confirmationError.collectAsState()

    LaunchedEffect(reservationId) {
        if (reservationId > 0) {
            viewModel.loadReservationDetails(reservationId)
        }
    }

    val currentReservation = reservation?.takeIf { reservationId <= 0 || it.idReserva == reservationId }
    val isPending = currentReservation?.estado == ReservaEstado.PENDIENTE

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF9F9F9))
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        when {
            isLoading && currentReservation == null -> {
                CircularProgressIndicator(color = Color(0xFF6200EA))
            }

            !errorMessage.isNullOrBlank() && currentReservation == null -> {
                Text(
                    text = errorMessage!!,
                    color = Color(0xFFC62828),
                    textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(16.dp))
                Button(
                    onClick = onGoToReservations,
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF6200EA))
                ) {
                    Text("Ir a Mis Reservas", color = Color.White)
                }
            }

            else -> {
                Box(
                    modifier = Modifier
                        .size(80.dp)
                        .background(
                            color = if (isPending) Color(0xFFFFF3E0) else Color(0xFFE8F5E9),
                            shape = CircleShape
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (isPending) Icons.Default.Schedule else Icons.Default.Check,
                        contentDescription = null,
                        tint = if (isPending) Color(0xFFE65100) else Color(0xFF4CAF50),
                        modifier = Modifier.size(44.dp)
                    )
                }

                Spacer(modifier = Modifier.height(20.dp))

                Text(
                    text = if (isPending) "¡Solicitud enviada!" else "¡Reserva confirmada!",
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.Black,
                    textAlign = TextAlign.Center
                )

                Spacer(modifier = Modifier.height(8.dp))

                if (currentReservation != null) {
                    Surface(
                        color = if (isPending) Color(0xFFFFF3E0) else Color(0xFFE8E0FF),
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Text(
                            text = if (isPending) {
                                "Estado: PENDIENTE de confirmación"
                            } else {
                                "Estado: ${ReservaEstado.displayLabel(currentReservation.estado)}"
                            },
                            color = if (isPending) Color(0xFFE65100) else Color(0xFF6200EA),
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                Text(
                    text = if (isPending) {
                        "Tu reserva móvil nace en estado pendiente. Recepción la confirmará y podrás consultar su estado en Mis Reservas."
                    } else {
                        "Te esperamos en Salón Gaming Vicia2."
                    },
                    fontSize = 14.sp,
                    color = Color.Gray,
                    textAlign = TextAlign.Center
                )

                Spacer(modifier = Modifier.height(28.dp))

                if (currentReservation != null) {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            SummaryRow("Referencia", currentReservation.codigoRef)
                            SummaryRow("Servicio", currentReservation.servicio.nombre)
                            SummaryRow("Sala asignada", currentReservation.sala.nombre)
                            SummaryRow(
                                "Fecha y hora",
                                DateTimeUtils.formatFullDateTime(
                                    currentReservation.inicio,
                                    currentReservation.fin
                                )
                            )
                            SummaryRow("Duración", "${currentReservation.duracionAplicadaMin} min")
                            SummaryRow(
                                "Precio orientativo",
                                DateTimeUtils.formatPrice(currentReservation.precioAplicado)
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(32.dp))

                Button(
                    onClick = onGoToReservations,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFF6200EA),
                        contentColor = Color.White
                    )
                ) {
                    Text("Ver en Mis Reservas", fontSize = 16.sp, color = Color.White)
                }
            }
        }
    }
}

@Composable
private fun SummaryRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, color = Color.Gray, fontSize = 14.sp)
        Spacer(modifier = Modifier.width(12.dp))
        Text(
            value,
            fontWeight = FontWeight.Bold,
            fontSize = 14.sp,
            color = Color.Black,
            textAlign = TextAlign.End
        )
    }
}
