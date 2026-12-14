package com.example.prototipo.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.prototipo.viewmodel.ViciaViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BookingScreen(
    viewModel: ViciaViewModel,
    onBack: () -> Unit,
    onBookingConfirmed: (String) -> Unit
) {
    val experience = viewModel.selectedExperience ?: return

    var selectedDate by remember { mutableStateOf("27") }
    var selectedTime by remember { mutableStateOf("") }

    val dates = listOf(
        Pair("L", "26"), Pair("M", "27"), Pair("X", "28"), Pair("J", "29")
    )

    val timeSlots = listOf(
        Pair("16:00h", "Libre"),
        Pair("17:00h", "Ocupada"),
        Pair("18:00h", "Libre"),
        Pair("19:00h", "Ocupada"),
        Pair("20:00h", "Libre")
    )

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
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Volver", tint = Color(0xFF6200EA))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Volver", color = Color(0xFF6200EA), fontWeight = FontWeight.Medium, fontSize = 16.sp)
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
                .padding(16.dp)
        ) {
            Text("Elige día y hora", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = Color.Black)

            Spacer(modifier = Modifier.height(16.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(experience.title, color = Color(0xFF6200EA), fontWeight = FontWeight.Bold, fontSize = 14.sp)
                Spacer(modifier = Modifier.width(16.dp))
                Surface(
                    color = Color.LightGray.copy(alpha = 0.3f),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Text(
                        "${experience.durationMin} min - ~${experience.price} €",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        color = Color.Black
                    )
                }
            }

            Spacer(modifier = Modifier.height(24.dp))

            LazyRow(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                items(dates) { (day, num) ->
                    val isSelected = selectedDate == num
                    Column(
                        modifier = Modifier
                            .size(60.dp)
                            .border(
                                width = 1.dp,
                                color = if (isSelected) Color(0xFF6200EA) else Color.LightGray,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .background(
                                color = if (isSelected) Color(0xFF6200EA) else Color.White,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .clickable { selectedDate = num },
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text(day, fontSize = 12.sp, color = if (isSelected) Color.White else Color.Gray)
                        Text(num, fontSize = 18.sp, fontWeight = FontWeight.Bold, color = if (isSelected) Color.White else Color.Black)
                    }
                }
            }

            Spacer(modifier = Modifier.height(24.dp))

            Text("Franjas horarias - Sala única", fontSize = 14.sp, color = Color.Gray)
            Spacer(modifier = Modifier.height(8.dp))

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                timeSlots.forEach { (time, status) ->
                    val isSelected = selectedTime == time
                    val isFree = status == "Libre"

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
                                    else -> Color.Transparent
                                },
                                shape = RoundedCornerShape(24.dp)
                            )
                            .clickable(enabled = isFree) { selectedTime = time }
                            .padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            time,
                            fontWeight = FontWeight.Bold,
                            color = if (isSelected) Color(0xFF6200EA) else if (isFree) Color.Black else Color.Gray
                        )
                        Text(
                            if (isSelected) "Elegida por ti" else status,
                            fontSize = 14.sp,
                            color = if (isSelected) Color(0xFF6200EA) else if (isFree) Color(0xFF4CAF50) else Color.Gray
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.weight(1f))

            if (selectedTime.isNotEmpty()) {
                Button(
                    onClick = {
                        val reservation = viewModel.addReservation(experience, "Oct $selectedDate", selectedTime)
                        onBookingConfirmed(reservation.id)
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFF6200EA),
                        contentColor = Color.White
                    )
                ) {
                    Text("Confirmar reserva $selectedTime", fontSize = 16.sp, color = Color.White)
                }
            }
        }
    }
}
