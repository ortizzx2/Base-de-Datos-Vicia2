"""Ventana de inicio de sesión exclusivo para personal de Salón Gaming Vicia2."""
from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QCheckBox,
    QDialog,
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QPushButton,
    QVBoxLayout,
)

from .api_client import ApiClientError, Vicia2ApiClient
from .styles import apply_card_shadow


class LoginDialog(QDialog):
    def __init__(self, api: Vicia2ApiClient, parent=None):
        super().__init__(parent)
        self.api = api
        self.setWindowTitle("Vicia2 Escritorio — Inicio de sesión")
        self.setFixedSize(440, 490)
        self._build_ui()

    def _build_ui(self) -> None:
        root = QVBoxLayout(self)
        root.setContentsMargins(30, 28, 30, 24)
        root.setSpacing(14)

        # Logo V2 centrado
        badge_row = QHBoxLayout()
        badge_row.setAlignment(Qt.AlignmentFlag.AlignCenter)
        badge = QLabel("V2")
        badge.setObjectName("BrandBadge")
        badge.setFixedSize(56, 56)
        badge.setAlignment(Qt.AlignmentFlag.AlignCenter)
        apply_card_shadow(badge, blur=20, alpha=45)
        badge_row.addWidget(badge)
        root.addLayout(badge_row)

        brand = QLabel("Salón Gaming <span style='color:#6200EA;'>Vicia2</span>")
        brand.setObjectName("BrandTitle")
        brand.setAlignment(Qt.AlignmentFlag.AlignCenter)
        root.addWidget(brand)

        subtitle = QLabel("Consola de recepción y administración · Acceso exclusivo personal")
        subtitle.setObjectName("Muted")
        subtitle.setAlignment(Qt.AlignmentFlag.AlignCenter)
        subtitle.setWordWrap(True)
        root.addWidget(subtitle)

        card = QFrame()
        card.setObjectName("Card")
        apply_card_shadow(card, blur=24, alpha=25)
        form_layout = QVBoxLayout(card)
        form_layout.setContentsMargins(24, 22, 24, 22)
        form_layout.setSpacing(10)

        self.error_label = QLabel("")
        self.error_label.setWordWrap(True)
        self.error_label.setStyleSheet(
            "background-color: #FFF1F2; color: #BE123C; border: 1px solid #FECDD3;"
            "border-radius: 10px; padding: 9px 12px; font-size: 12px; font-weight: 500;"
        )
        self.error_label.hide()
        form_layout.addWidget(self.error_label)

        lbl_email = QLabel("Correo electrónico")
        lbl_email.setObjectName("FieldLabel")
        self.email_input = QLineEdit()
        self.email_input.setPlaceholderText("admin@vicia2.es")
        self.email_input.setText("admin@vicia2.es")
        form_layout.addWidget(lbl_email)
        form_layout.addWidget(self.email_input)

        lbl_pass = QLabel("Contraseña")
        lbl_pass.setObjectName("FieldLabel")
        self.pass_input = QLineEdit()
        self.pass_input.setEchoMode(QLineEdit.EchoMode.Password)
        self.pass_input.setPlaceholderText("••••••••")
        self.pass_input.returnPressed.connect(self._handle_login)
        form_layout.addWidget(lbl_pass)
        form_layout.addWidget(self.pass_input)

        self.show_pass = QCheckBox("Mostrar contraseña")
        self.show_pass.toggled.connect(
            lambda checked: self.pass_input.setEchoMode(
                QLineEdit.EchoMode.Normal if checked else QLineEdit.EchoMode.Password
            )
        )
        form_layout.addWidget(self.show_pass)

        self.login_btn = QPushButton("Iniciar sesión")
        self.login_btn.setObjectName("PrimaryButton")
        self.login_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.login_btn.setMinimumHeight(40)
        self.login_btn.clicked.connect(self._handle_login)
        form_layout.addSpacing(6)
        form_layout.addWidget(self.login_btn)

        root.addWidget(card)

        footer = QLabel(f"Servidor: {self.api.base_url}")
        footer.setObjectName("Muted")
        footer.setAlignment(Qt.AlignmentFlag.AlignCenter)
        root.addWidget(footer)

    def _handle_login(self) -> None:
        email = self.email_input.text().strip()
        password = self.pass_input.text()
        self.error_label.hide()

        if not email or not password:
            self._show_error("Introduce tu correo electrónico y contraseña.")
            return

        self.login_btn.setEnabled(False)
        self.login_btn.setText("Verificando acceso...")
        try:
            self.api.login(email, password)
            self.accept()
        except ApiClientError as exc:
            self._show_error(exc.message)
        finally:
            self.login_btn.setEnabled(True)
            self.login_btn.setText("Iniciar sesión")

    def _show_error(self, msg: str) -> None:
        self.error_label.setText(msg)
        self.error_label.show()
