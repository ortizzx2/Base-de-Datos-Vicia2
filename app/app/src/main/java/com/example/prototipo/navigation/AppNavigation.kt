package com.example.prototipo.navigation

import androidx.compose.runtime.Composable
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.example.prototipo.viewmodel.ViciaViewModel
import com.example.prototipo.ui.screens.LoginScreen
import com.example.prototipo.ui.screens.MainScreen
import com.example.prototipo.ui.screens.BookingScreen
import com.example.prototipo.ui.screens.ConfirmationScreen

sealed class Screen(val route: String) {
    object Login : Screen("login")
    object Register : Screen("register")
    object Main : Screen("main")
    object Booking : Screen("booking")
    object Confirmation : Screen("confirmation/{reservationId}") {
        fun createRoute(reservationId: String) = "confirmation/$reservationId"
    }
}

@Composable
fun AppNavigation() {
    val navController = rememberNavController()
    val viewModel: ViciaViewModel = viewModel()

    NavHost(navController = navController, startDestination = Screen.Login.route) {
        composable(Screen.Login.route) {
            LoginScreen(
                viewModel = viewModel,
                onLoginSuccess = {
                    navController.navigate(Screen.Main.route) {
                        popUpTo(Screen.Login.route) { inclusive = true }
                    }
                },
                onNavigateToRegister = {
                    navController.navigate(Screen.Register.route)
                }
            )
        }
        composable(Screen.Register.route) {
            com.example.prototipo.ui.screens.RegisterScreen(
                viewModel = viewModel,
                onRegisterSuccess = {
                    navController.navigate(Screen.Main.route) {
                        popUpTo(Screen.Login.route) { inclusive = true }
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
                        popUpTo(Screen.Main.route) { inclusive = true }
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
        composable(Screen.Confirmation.route) { backStackEntry ->
            val reservationId = backStackEntry.arguments?.getString("reservationId")
            ConfirmationScreen(
                viewModel = viewModel,
                reservationId = reservationId,
                onGoToReservations = {
                    // Navigate to MainScreen, but we need to tell it to show Reservations tab.
                    // A simple way is to pop back to MainScreen. The navigation inside MainScreen would need a deep link or argument,
                    // but for prototype, popping back to Main is okay. Or we can just popBackStack to Main and the user selects the tab.
                    navController.navigate(Screen.Main.route) {
                        popUpTo(Screen.Main.route) { inclusive = true }
                    }
                }
            )
        }
    }
}
