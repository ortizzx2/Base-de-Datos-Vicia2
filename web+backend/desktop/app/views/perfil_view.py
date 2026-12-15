"""Vista 4: Mi Perfil y Cambio de Contraseña del Personal."""
from __future__ import annotations

from PySide6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QVBoxLayout,
    QWidget,
)

from ..api_client import (
    ApiClientError,
    Vicia2ApiClient,
    es_telefono_e164_valido,
    normalizar_telefono_e164,
)


class PerfilView(QWidget):
    def __init__(self, api: Vicia2ApiClient, on_unauthorized, on_profile_updated, parent=None):
        super().__init__(parent)
        self.api = api
        self.on_unauthorized = on_unauthorized
        self.on_profile_updated = on_profile_updated
        self._build_ui()

    def _build_ui(self) -> None:
        root = QVBoxLayout(self)
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(14)

        title = QLabel("Mi Perfil de Personal")
        title.setObjectName("Title")
        root.addWidget(title)

        row = QHBoxLayout()
        row.setSpacing(14)

        # Tarjeta datos personales
        data_card = QFrame()
        data_card.setObjectName("Card")
        dl = QVBoxLayout(data_card)
        dl.setContentsMargins(18, 18, 18, 18)
        dl.setSpacing(8)

        lbl_d = QLabel("Datos personales")
        lbl_d.setObjectName("SectionTitle")
        dl.addWidget(lbl_d)

        self.rol_label = QLabel("")
        self.rol_label.setObjectName("Muted")
        dl.addWidget(self.rol_label)

        dl.addWidget(QLabel("Nombre completo"))
        self.nombre_input = QLineEdit()
        dl.addWidget(self.nombre_input)

        dl.addWidget(QLabel("Correo electrónico"))
        self.email_input = QLineEdit()
        dl.addWidget(self.email_input)

        dl.addWidget(QLabel("Teléfono (E.164)"))
        self.tel_input = QLineEdit()
        dl.addWidget(self.tel_input)

        btn_save = QPushButton("Guardar cambios")
        btn_save.setObjectName("PrimaryButton")
        btn_save.clicked.connect(self._save_profile)
        dl.addSpacing(8)
        dl.addWidget(btn_save)
        dl.addStretch()

        # Tarjeta contraseña
        pass_card = QFrame()
        pass_card.setObjectName("Card")
        pl = QVBoxLayout(pass_card)
        pl.setContentsMargins(18, 18, 18, 18)
        pl.setSpacing(8)

        lbl_p = QLabel("Cambiar contraseña")
        lbl_p.setObjectName("SectionTitle")
        pl.addWidget(lbl_p)

        pl.addWidget(QLabel("Contraseña actual"))
        self.pass_actual = QLineEdit()
        self.pass_actual.setEchoMode(QLineEdit.EchoMode.Password)
        pl.addWidget(self.pass_actual)

        pl.addWidget(QLabel("Nueva contraseña (mínimo 8 caracteres)"))
        self.pass_nueva = QLineEdit()
        self.pass_nueva.setEchoMode(QLineEdit.EchoMode.Password)
        pl.addWidget(self.pass_nueva)

        btn_pass = QPushButton("Actualizar contraseña")
        btn_pass.setObjectName("SoftButton")
        btn_pass.clicked.connect(self._save_password)
        pl.addSpacing(8)
        pl.addWidget(btn_pass)
        pl.addStretch()

        row.addWidget(data_card, 1)
        row.addWidget(pass_card, 1)
        root.addLayout(row)
        root.addStretch()

    def refresh_all(self) -> None:
        try:
            user = self.api.get_me()
        except ApiClientError as exc:
            self._handle_error(exc)
            return
        self.rol_label.setText(f"Rol activo: {user.get('rol')} · ID #{user.get('id_usuario')}")
        self.nombre_input.setText(user.get("nombre") or "")
        self.email_input.setText(user.get("email") or "")
        self.tel_input.setText(user.get("telefono") or "")

    def _save_profile(self) -> None:
        nombre = self.nombre_input.text().strip()
        email = self.email_input.text().strip()
        tel = normalizar_telefono_e164(self.tel_input.text())
        if not nombre or not email or not es_telefono_e164_valido(tel):
            QMessageBox.warning(
                self,
                "Datos inválidos",
                "Revisa nombre, correo electrónico y teléfono en formato E.164 (+34...).",
            )
            return
        try:
            self.api.update_me(nombre=nombre, email=email, telefono=tel)
            self.on_profile_updated()
            QMessageBox.information(self, "Perfil guardado", "Tus datos se han actualizado.")
        except ApiClientError as exc:
            self._handle_error(exc)

    def _save_password(self) -> None:
        actual = self.pass_actual.text()
        nueva = self.pass_nueva.text()
        if not actual or len(nueva) < 8:
            QMessageBox.warning(
                self,
                "Contraseña no válida",
                "Introduce tu contraseña actual y una nueva de al menos 8 caracteres.",
            )
            return
        try:
            self.api.update_password(actual, nueva)
            self.pass_actual.clear()
            self.pass_nueva.clear()
            QMessageBox.information(self, "Contraseña actualizada", "Cambio realizado correctamente.")
        except ApiClientError as exc:
            self._handle_error(exc)

    def _handle_error(self, exc: ApiClientError) -> None:
        if exc.status_code == 401:
            self.on_unauthorized()
            return
        QMessageBox.critical(self, "Error de API", exc.message)
