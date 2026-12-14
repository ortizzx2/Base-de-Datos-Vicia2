package com.example.prototipo.ui.screens

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.VideogameAsset
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.prototipo.viewmodel.ViciaViewModel

sealed class BottomNavItem(val route: String, val icon: ImageVector, val title: String) {
    object Catalog : BottomNavItem("catalog", Icons.Default.VideogameAsset, "Catálogo")
    object Reservations : BottomNavItem("reservations", Icons.AutoMirrored.Filled.List, "Reservas")
    object About : BottomNavItem("about", Icons.Default.Info, "Sobre Vicia2")
    object Profile : BottomNavItem("profile", Icons.Default.Person, "Perfil")
}

@Composable
fun MainScreen(
    viewModel: ViciaViewModel,
    onNavigateToBooking: () -> Unit,
    onLogout: () -> Unit
) {
    val navController = rememberNavController()
    val pendingTab by viewModel.pendingMainTab.collectAsState()

    LaunchedEffect(pendingTab) {
        val targetRoute = pendingTab
        if (!targetRoute.isNullOrBlank()) {
            navController.navigate(targetRoute) {
                popUpTo(navController.graph.startDestinationId) {
                    saveState = true
                }
                launchSingleTop = true
                restoreState = true
            }
            viewModel.consumePendingMainTab()
        }
    }

    Scaffold(
        bottomBar = {
            BottomNavigationBar(navController = navController)
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = BottomNavItem.Catalog.route,
            modifier = Modifier.padding(innerPadding)
        ) {
            composable(BottomNavItem.Catalog.route) {
                CatalogScreen(viewModel = viewModel, onNavigateToBooking = onNavigateToBooking)
            }
            composable(BottomNavItem.Reservations.route) {
                MyReservationsScreen(viewModel = viewModel)
            }
            composable(BottomNavItem.About.route) {
                AboutScreen()
            }
            composable(BottomNavItem.Profile.route) {
                ProfileScreen(viewModel = viewModel, onLogout = onLogout)
            }
        }
    }
}

@Composable
fun BottomNavigationBar(navController: NavHostController) {
    val items = listOf(
        BottomNavItem.Catalog,
        BottomNavItem.Reservations,
        BottomNavItem.About,
        BottomNavItem.Profile
    )
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route

    NavigationBar(
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        items.forEach { item ->
            NavigationBarItem(
                icon = { Icon(item.icon, contentDescription = item.title) },
                label = { Text(item.title) },
                selected = currentRoute == item.route,
                onClick = {
                    navController.navigate(item.route) {
                        popUpTo(navController.graph.startDestinationId) {
                            saveState = true
                        }
                        launchSingleTop = true
                        restoreState = true
                    }
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = MaterialTheme.colorScheme.primary,
                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    selectedTextColor = MaterialTheme.colorScheme.primary,
                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    indicatorColor = MaterialTheme.colorScheme.surfaceVariant
                )
            )
        }
    }
}
