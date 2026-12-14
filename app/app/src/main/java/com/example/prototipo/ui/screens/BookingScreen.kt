package com.example.prototipo.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.prototipo.data.api.DateTimeUtils
import com.example.prototipo.data.api.Franja
import com.example.prototipo.model.AsignacionSala
import com.example.prototipo.viewmodel.ViciaViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BookingScreen(
    viewModel: ViciaViewModel,
    onBack: () -> Unit,
    onBookingConfirmed: (Int) -> Unit
) {
    val service by viewModel.selectedService.collectAsState()
    val currentService = service ?: return

    val availability by viewModel.availability.collectAsState()
    val availabilityLoading by viewModel.availabilityLoading.collectAsState()
    val availabilityError by viewModel.availabilityError.collectAsState()
    val bookingLoading by viewModel.bookingLoading.collectAsState()
    val bookingError by viewModel.bookingError.collectAsState()

    val isAutomaticRoom = currentService.asignacionSala == AsignacionSala.AUTOMATICA
    val upcomingDates = remember { DateTimeUtils.getUpcomingDates(14) }
    var selectedDate by remember { mutableStateOf(upcomingDates.first().apiDate) }
    var selectedSalaId by remember(currentService.idServicio) {
        mutableStateOf(currentService.salas.firstOrNull()?.idSala)
    }
    var selectedFranja by remember { mutableStateOf<Franja?>(null) }

    // Cargar disponibilidad cuando cambia el servicio o el día seleccionado
    LaunchedEffect(currentService.idServicio, selectedDate) {
        selectedFranja = null
        viewModel.clearBookingError()
        viewModel.loadAvailability(
            serviceId = currentService.idServicio,
            fecha = selectedDate
        )
    }

    // Mantener una sala seleccionada válida cuando el cliente elige sala
    LaunchedEffect(availability, isAutomaticRoom) {
        if (!isAutomaticRoom && availability.isNotEmpty()) {
            if (selectedSalaId == null || availability.none { it.idSala == selectedSalaId }) {
                selectedSalaId = availability.first().idSala
            }
        }
    }

    // Calcular franjas a mostrar según asignacion_sala
    val displayedSlots: List<Franja> = remember(availability, selectedSalaId, isAutomaticRoom) {
        if (availability.isEmpty()) {
            emptyList()
        } else if (isAutomaticRoom) {
            if (availability.size == 1) {
                availability.first().franjas
            } else {
                // Si el backend devolviera varias salas, agregamos por inicio (libre si alguna está libre)
                availability
                    .flatMap { it.franjas }
                    .groupBy { it.inicio }
                    .values
                    .map { group ->
                        val first = group.first()
                        val anyFree = group.any { it.libre }
                        first.copy(libre = anyFree)
                    }
                    .sortedBy { it.inicio }
            }
        } else {
            availability.firstOrNull { it.idSala == selectedSalaId }?.franjas
                ?: availability.first().franjas
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { },
                navigationIcon = {
                    Row(
                        modifier = Modifier
                            .clickable { onBack() }
                            .padding(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Volver",
                            tint = Color(0xFF6200EA)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            "Volver",
                            color = Color(0xFF6200EA),
                            fontWeight = FontWeight.Medium,
                            fontSize = 16.sp
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Color(0xFFF9F9F9))
            )
        },
        containerColor = Color(0xFFF9F9F9)
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(horizontal = 16.dp, vertical = 8.dp)
        ) {
            Text("Elige día y hora", fontSize = 26.sp, fontWeight = FontWeight.Bold, color = Color.Black)

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    currentService.nombre,
                    color = Color(0xFF6200EA),
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    modifier = Modifier.weight(1f, fill = false)
                )
                Surface(
                    color = Color.LightGray.copy(alpha = 0.3f),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Text(
                        "${currentService.duracionMin} min · ~${DateTimeUtils.formatPrice(currentService.precioOrientativo)}",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        color = Color.Black
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Selector de fechas reales (YYYY-MM-DD en Europe/Madrid)
            LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                items(upcomingDates, key = { it.apiDate }) { dateOption ->
                    val isSelected = selectedDate == dateOption.apiDate
                    Column(
                        modifier = Modifier
                            .width(64.dp)
                            .height(74.dp)
                            .border(
                                width = 1.dp,
                                color = if (isSelected) Color(0xFF6200EA) else Color.LightGray,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .background(
                                color = if (isSelected) Color(0xFF6200EA) else Color.White,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .clickable(enabled = !bookingLoading) {
                                selectedDate = dateOption.apiDate
                            },
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text(
                            dateOption.dayOfWeek,
                            fontSize = 11.sp,
                            color = if (isSelected) Color.White else Color.Gray
                        )
                        Text(
                            dateOption.dayNumber,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isSelected) Color.White else Color.Black
                        )
                        Text(
                            dateOption.monthShort,
                            fontSize = 10.sp,
                            color = if (isSelected) Color.White.copy(alpha = 0.9f) else Color.Gray
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Selector de sala o aviso de asignación automática
            if (isAutomaticRoom) {
                Surface(
                    color = Color(0xFFF0E6FF),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "Asignación automática: se te asignará un puesto libre al confirmar la reserva.",
                        color = Color(0xFF6200EA),
                        fontSize = 12.sp,
                        modifier = Modifier.padding(10.dp)
                    )
                }
            } else {
                Text("Elige sala", fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Color.DarkGray)
                Spacer(modifier = Modifier.height(6.dp))
                val rooms = if (availability.isNotEmpty()) {
                    availability.map { it.idSala to it.sala }
                } else {
                    currentService.salas.map { it.idSala to it.nombre }
                }
                if (rooms.isNotEmpty()) {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(rooms, key = { it.first }) { (roomId, roomName) ->
                            FilterChip(
                                selected = selectedSalaId == roomId,
                                onClick = {
                                    selectedSalaId = roomId
                                    selectedFranja = null
                                    viewModel.clearBookingError()
                                },
                                label = { Text(roomName) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = Color(0xFF6200EA),
                                    selectedLabelColor = Color.White
                                )
                            )
                        }
                    }
                }
            }

            if (!bookingError.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(12.dp))
                Surface(
                    color = Color(0xFFFFEBEE),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = bookingError!!,
                        color = Color(0xFFC62828),
                        fontSize = 13.sp,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            Text(
                text = "Franjas horarias disponibles",
                fontSize = 14.sp,
                color = Color.Gray
            )
            Spacer(modifier = Modifier.height(8.dp))

            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
            ) {
                when {
                    availabilityLoading -> {
                        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator(color = Color(0xFF6200EA))
                        }
                    }

                    !availabilityError.isNullOrBlank() -> {
                        Column(
                            modifier = Modifier.fillMaxSize(),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = availabilityError!!,
                                color = Color(0xFFC62828),
                                fontSize = 14.sp
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Button(
                                onClick = {
                                    viewModel.loadAvailability(
                                        serviceId = currentService.idServicio,
                                        fecha = selectedDate
                                    )
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF6200EA))
                            ) {
                                Text("Reintentar", color = Color.White)
                            }
                        }
                    }

                    displayedSlots.isEmpty() -> {
                        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            Text(
                                "No hay franjas disponibles para este día.",
                                color = Color.Gray,
                                fontSize = 14.sp
                            )
                        }
                    }

                    else -> {
                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            contentPadding = PaddingValues(bottom = 12.dp)
                        ) {
                            items(displayedSlots, key = { it.inicio }) { franja ->
                                val isSelected = selectedFranja?.inicio == franja.inicio
                                val isFree = franja.libre
                                val labelTime = DateTimeUtils.formatTimeRange(franja.inicio, franja.fin)

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(50.dp)
                                        .border(
                                            width = 1.dp,
                                            color = when {
                                                isSelected -> Color(0xFF6200EA)
                                                isFree -> Color(0xFF4CAF50)
                                                else -> Color.Transparent
                                            },
                                            shape = RoundedCornerShape(24.dp)
                                        )
                                        .background(
                                            color = when {
                                                isSelected -> Color(0xFFE8E0FF)
                                                !isFree -> Color(0xFFF0F0F0)
                                                else -> Color.White
                                            },
                                            shape = RoundedCornerShape(24.dp)
                                        )
                                        .clickable(enabled = isFree && !bookingLoading) {
                                            selectedFranja = franja
                                            viewModel.clearBookingError()
                                        }
                                        .padding(horizontal = 16.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = labelTime,
                                        fontWeight = FontWeight.Bold,
                                        color = when {
                                            isSelected -> Color(0xFF6200EA)
                                            isFree -> Color.Black
                                            else -> Color.Gray
                                        }
                                    )
                                    Text(
                                        text = when {
                                            isSelected -> "Elegida por ti"
                                            isFree -> "Libre"
                                            else -> "Ocupada"
                                        },
                                        fontSize = 14.sp,
                                        color = when {
                                            isSelected -> Color(0xFF6200EA)
                                            isFree -> Color(0xFF4CAF50)
                                            else -> Color.Gray
                                        }
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (selectedFranja != null) {
                Spacer(modifier = Modifier.height(8.dp))
                val chosen = selectedFranja!!
                Button(
                    onClick = {
                        viewModel.createReservation(
                            service = currentService,
                            selectedDate = selectedDate,
                            inicioIso = chosen.inicio,
                            selectedSalaId = if (isAutomaticRoom) null else selectedSalaId,
                            onSlotConflictReload = { selectedFranja = null },
                            onSuccess = { created ->
                                onBookingConfirmed(created.idReserva)
                            }
                        )
                    },
                    enabled = !bookingLoading,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFF6200EA),
                        contentColor = Color.White
                    )
                ) {
                    if (bookingLoading) {
                        CircularProgressIndicator(
                            color = Color.White,
                            strokeWidth = 2.dp,
                            modifier = Modifier.size(22.dp)
                        )
                    } else {
                        Text(
                            "Solicitar reserva ${DateTimeUtils.extractTime(chosen.inicio)}h",
                            fontSize = 16.sp,
                            color = Color.White
                        )
                    }
                }
            }
        }
    }
}
