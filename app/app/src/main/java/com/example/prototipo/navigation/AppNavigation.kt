package com.example.prototipo.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.example.prototipo.ui.screens.BookingScreen
import com.example.prototipo.ui.screens.BottomNavItem
import com.example.prototipo.ui.screens.ConfirmationScreen
import com.example.prototipo.ui.screens.LoginScreen
import com.example.prototipo.ui.screens.MainScreen
import com.example.prototipo.ui.screens.RegisterScreen
import com.example.prototipo.viewmodel.ViciaViewModel

sealed class Screen(val route: String) {
    object Login : Screen("login")
    object Register : Screen("register")
    object Main : Screen("main")
    object Booking : Screen("booking")
    object Confirmation : Screen("confirmation/{reservationId}") {
        fun createRoute(reservationId: Int) = "confirmation/$reservationId"
    }
}

@Composable
fun AppNavigation() {
    val navController = rememberNavController()
    val viewModel: ViciaViewModel = viewModel()

    val startDestination = remember {
        if (viewModel.hasActiveSession) Screen.Main.route else Screen.Login.route
    }

    val sessionExpiredMessage by viewModel.sessionExpiredMessage.collectAsState()

    // Redirección automática al Login cuando cualquier endpoint protegido devuelve 401
    LaunchedEffect(sessionExpiredMessage) {
        if (!sessionExpiredMessage.isNullOrBlank()) {
            navController.navigate(Screen.Login.route) {
                popUpTo(0) { inclusive = true }
                launchSingleTop = true
            }
        }
    }

    NavHost(navController = navController, startDestination = startDestination) {
        composable(Screen.Login.route) {
            LoginScreen(
                viewModel = viewModel,
                onLoginSuccess = {
                    navController.navigate(Screen.Main.route) {
                        popUpTo(Screen.Login.route) { inclusive = true }
                        launchSingleTop = true
                    }
                },
                onNavigateToRegister = {
                    viewModel.clearAuthMessages()
                    navController.navigate(Screen.Register.route)
                }
            )
        }
        composable(Screen.Register.route) {
            RegisterScreen(
                viewModel = viewModel,
                onRegisterSuccess = {
                    navController.navigate(Screen.Main.route) {
                        popUpTo(0) { inclusive = true }
                        launchSingleTop = true
                    }
                },
                onBackToLogin = {
                    navController.popBackStack()
                }
            )
        }
        composable(Screen.Main.route) {
            MainScreen(
                viewModel = viewModel,
                onNavigateToBooking = {
                    navController.navigate(Screen.Booking.route)
                },
                onLogout = {
                    navController.navigate(Screen.Login.route) {
                        popUpTo(0) { inclusive = true }
                        launchSingleTop = true
                    }
                }
            )
        }
        composable(Screen.Booking.route) {
            BookingScreen(
                viewModel = viewModel,
                onBack = { navController.popBackStack() },
                onBookingConfirmed = { reservationId ->
                    navController.navigate(Screen.Confirmation.createRoute(reservationId)) {
                        popUpTo(Screen.Booking.route) { inclusive = true }
                    }
                }
            )
        }
        composable(
            route = Screen.Confirmation.route,
            arguments = listOf(navArgument("reservationId") { type = NavType.IntType })
        ) { backStackEntry ->
            val reservationId = backStackEntry.arguments?.getInt("reservationId") ?: -1
            ConfirmationScreen(
                viewModel = viewModel,
                reservationId = reservationId,
                onGoToReservations = {
                    viewModel.requestMainTab(BottomNavItem.Reservations.route)
                    navController.navigate(Screen.Main.route) {
                        popUpTo(Screen.Main.route) { inclusive = true }
                        launchSingleTop = true
                    }
                }
            )
        }
    }
}
