package com.example.prototipo.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.VideogameAsset
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.prototipo.data.api.DateTimeUtils
import com.example.prototipo.data.api.Servicio
import com.example.prototipo.model.AsignacionSala
import com.example.prototipo.viewmodel.ViciaViewModel

@Composable
fun CatalogScreen(
    viewModel: ViciaViewModel,
    onNavigateToBooking: () -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }

    val zones by viewModel.zones.collectAsState()
    val selectedZoneId by viewModel.selectedZoneId.collectAsState()
    val services by viewModel.services.collectAsState()
    val isLoading by viewModel.catalogLoading.collectAsState()
    val errorMessage by viewModel.catalogError.collectAsState()

    LaunchedEffect(Unit) {
        viewModel.loadCatalog()
    }

    val filteredServices = remember(services, searchQuery) {
        val query = searchQuery.trim().lowercase()
        if (query.isBlank()) {
            services
        } else {
            services.filter { service ->
                service.nombre.lowercase().contains(query) ||
                    service.zona.lowercase().contains(query) ||
                    (service.descripcion?.lowercase()?.contains(query) == true)
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF9F9F9))
            .padding(16.dp)
    ) {
        Text("Catálogo", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = Color.Black)
        Text("Elige tu próxima experiencia", fontSize = 14.sp, color = Color.Gray)

        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Filtrar experiencias gaming...") },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = Color.Black,
                unfocusedTextColor = Color.Black,
                unfocusedContainerColor = Color.White,
                focusedContainerColor = Color.White,
                unfocusedBorderColor = Color.LightGray,
                focusedBorderColor = Color(0xFF6200EA),
                focusedPlaceholderColor = Color.Gray,
                unfocusedPlaceholderColor = Color.Gray
            )
        )

        if (zones.isNotEmpty()) {
            Spacer(modifier = Modifier.height(12.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    FilterChip(
                        selected = selectedZoneId == null,
                        onClick = { viewModel.selectZone(null) },
                        label = { Text("Todas") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = Color(0xFF6200EA),
                            selectedLabelColor = Color.White
                        )
                    )
                }
                items(zones, key = { it.idZona }) { zone ->
                    FilterChip(
                        selected = selectedZoneId == zone.idZona,
                        onClick = { viewModel.selectZone(zone.idZona) },
                        label = { Text(zone.nombre) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = Color(0xFF6200EA),
                            selectedLabelColor = Color.White
                        )
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        when {
            isLoading && services.isEmpty() -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = Color(0xFF6200EA))
                }
            }

            !errorMessage.isNullOrBlank() && services.isEmpty() -> {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = errorMessage!!,
                        color = Color(0xFFC62828),
                        fontSize = 14.sp
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = { viewModel.loadCatalog() },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF6200EA))
                    ) {
                        Text("Reintentar", color = Color.White)
                    }
                }
            }

            filteredServices.isEmpty() -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No hay experiencias disponibles.", color = Color.Gray, fontSize = 14.sp)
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
                if (!errorMessage.isNullOrBlank()) {
                    Surface(
                        color = Color(0xFFFFEBEE),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(bottom = 12.dp)
                    ) {
                        Text(
                            text = errorMessage!!,
                            color = Color(0xFFC62828),
                            fontSize = 13.sp,
                            modifier = Modifier.padding(12.dp)
                        )
                    }
                }

                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    items(filteredServices, key = { it.idServicio }) { service ->
                        ServiceCard(
                            service = service,
                            onClick = {
                                viewModel.selectService(service)
                                onNavigateToBooking()
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun ServiceCard(service: Servicio, onClick: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(100.dp)
                    .background(Color(0xFF8E62FA), shape = RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    Icons.Default.VideogameAsset,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(48.dp)
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    color = Color(0xFFF0E6FF),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Text(
                        service.zona,
                        color = Color(0xFF6200EA),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
                Text(
                    text = if (service.asignacionSala == AsignacionSala.AUTOMATICA) {
                        "Puesto automático"
                    } else {
                        "Elección de sala"
                    },
                    fontSize = 11.sp,
                    color = Color.Gray
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            Text(service.nombre, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = Color.Black)
            if (!service.descripcion.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(service.descripcion, color = Color.Gray, fontSize = 14.sp)
            }

            Spacer(modifier = Modifier.height(14.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Surface(
                    color = Color(0xFFF0E6FF),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Text(
                        "${service.duracionMin} min",
                        color = Color(0xFF6200EA),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    "~ ${DateTimeUtils.formatPrice(service.precioOrientativo)}",
                    fontWeight = FontWeight.Bold,
                    color = Color.Black
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            Button(
                onClick = onClick,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFF6200EA),
                    contentColor = Color.White
                )
            ) {
                Text("Ver detalle y reservar", fontSize = 16.sp, color = Color.White)
            }
        }
    }
}
