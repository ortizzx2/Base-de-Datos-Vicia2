"""Vista 3: Directorio de Clientes y Alta Rápida en Recepción."""
from __future__ import annotations

from typing import Any

from PySide6.QtCore import Qt
from PySide6.QtGui import QColor
from PySide6.QtWidgets import (
    QComboBox,
    QFrame,
    QHBoxLayout,
    QHeaderView,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QSplitter,
    QTableWidget,
    QTableWidgetItem,
    QVBoxLayout,
    QWidget,
)

from ..api_client import (
    ApiClientError,
    Vicia2ApiClient,
    es_telefono_e164_valido,
    format_fecha_hora,
    normalizar_telefono_e164,
)
from ..styles import apply_card_shadow, make_badge_widget


class ClientesView(QWidget):
    def __init__(self, api: Vicia2ApiClient, on_unauthorized, parent=None):
        super().__init__(parent)
        self.api = api
        self.on_unauthorized = on_unauthorized
        self.clientes: list[dict[str, Any]] = []
        self._build_ui()

    def _build_ui(self) -> None:
        root = QVBoxLayout(self)
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(12)

        top = QHBoxLayout()
        title = QLabel("Directorio de Clientes")
        title.setObjectName("Title")
        top.addWidget(title)
        top.addStretch()

        self.search_input = QLineEdit()
        self.search_input.setPlaceholderText("Buscar por nombre, teléfono o email...")
        self.search_input.setFixedWidth(280)
        self.search_input.returnPressed.connect(self.refresh_all)

        self.pending_combo = QComboBox()
        self.pending_combo.addItem("Todos", None)
        self.pending_combo.addItem("Solo pendientes de registro", True)
        self.pending_combo.addItem("Solo registrados en app", False)
        self.pending_combo.currentIndexChanged.connect(self.refresh_all)

        btn_search = QPushButton("Buscar")
        btn_search.setObjectName("SoftButton")
        btn_search.clicked.connect(self.refresh_all)

        top.addWidget(self.search_input)
        top.addWidget(self.pending_combo)
        top.addWidget(btn_search)
        root.addLayout(top)

        splitter = QSplitter(Qt.Orientation.Horizontal)
        splitter.setHandleWidth(10)

        # Tabla clientes
        left_card = QFrame()
        left_card.setObjectName("Card")
        apply_card_shadow(left_card)
        ll = QVBoxLayout(left_card)
        ll.setContentsMargins(14, 14, 14, 14)

        self.table = QTableWidget(0, 6)
        self.table.setAlternatingRowColors(True)
        self.table.setShowGrid(False)
        self.table.setHorizontalHeaderLabels(
            ["ID", "Nombre", "Teléfono", "Email", "Registro", "Fecha alta"]
        )
        self.table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.table.verticalHeader().setVisible(False)
        self.table.verticalHeader().setDefaultSectionSize(42)
        self.table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.table.horizontalHeader().setSectionResizeMode(0, QHeaderView.ResizeMode.ResizeToContents)
        self.table.horizontalHeader().setSectionResizeMode(4, QHeaderView.ResizeMode.ResizeToContents)
        ll.addWidget(self.table)
        splitter.addWidget(left_card)

        # Panel lateral: Alta rápida
        right_card = QFrame()
        right_card.setObjectName("Card")
        apply_card_shadow(right_card)
        rl = QVBoxLayout(right_card)
        rl.setContentsMargins(16, 16, 16, 16)
        rl.setSpacing(10)

        lbl_h = QLabel("Alta rápida de cliente (Recepción)")
        lbl_h.setObjectName("SectionTitle")
        rl.addWidget(lbl_h)

        lbl_info = QLabel(
            "Crea un cliente sin contraseña (pendiente de registro). Podrá reservar hoy y completar su cuenta en la app móvil usando su teléfono."
        )
        lbl_info.setWordWrap(True)
        lbl_info.setObjectName("Muted")
        rl.addWidget(lbl_info)

        rl.addWidget(QLabel("Nombre completo *"))
        self.nombre_input = QLineEdit()
        self.nombre_input.setPlaceholderText("Ej: Joan Vila")
        rl.addWidget(self.nombre_input)

        rl.addWidget(QLabel("Teléfono (E.164 o 9 dígitos) *"))
        self.tel_input = QLineEdit()
        self.tel_input.setPlaceholderText("+34611223344")
        rl.addWidget(self.tel_input)

        rl.addWidget(QLabel("Email (opcional)"))
        self.email_input = QLineEdit()
        self.email_input.setPlaceholderText("cliente@email.com")
        rl.addWidget(self.email_input)

        btn_create = QPushButton("+ Registrar cliente")
        btn_create.setObjectName("PrimaryButton")
        btn_create.clicked.connect(self._create_cliente)
        rl.addSpacing(6)
        rl.addWidget(btn_create)
        rl.addStretch()

        splitter.addWidget(right_card)
        splitter.setSizes([760, 360])
        root.addWidget(splitter, 1)

    def refresh_all(self) -> None:
        q = self.search_input.text().strip() or None
        pend = self.pending_combo.currentData()
        try:
            self.clientes = self.api.list_clientes(q=q, pendiente_registro=pend)
        except ApiClientError as exc:
            self._handle_error(exc)
            return

        self.table.setRowCount(len(self.clientes))
        for row_idx, c in enumerate(self.clientes):
            es_pend = bool(c.get("pendiente_registro"))
            vals = [
                str(c["id_usuario"]),
                c["nombre"],
                c.get("telefono") or "—",
                c.get("email") or "Sin email",
                "Pendiente registro" if es_pend else "Registrado",
                format_fecha_hora(c.get("fecha_alta")),
            ]
            for col_idx, val in enumerate(vals):
                if col_idx == 4:
                    bg, fg, bd = (
                        ("#FFFBEB", "#B45309", "#FDE68A")
                        if es_pend
                        else ("#ECFDF5", "#047857", "#A7F3D0")
                    )
                    self.table.setCellWidget(row_idx, col_idx, make_badge_widget(val, bg, fg, bd))
                    continue
                item = QTableWidgetItem(val)
                self.table.setItem(row_idx, col_idx, item)

    def _create_cliente(self) -> None:
        nombre = self.nombre_input.text().strip()
        tel = normalizar_telefono_e164(self.tel_input.text())
        email = self.email_input.text().strip() or None

        if not nombre or not es_telefono_e164_valido(tel):
            QMessageBox.warning(
                self,
                "Datos inválidos",
                "Introduce nombre y teléfono válido (ej. +34611223344 o 9 dígitos españoles).",
            )
            return

        try:
            creado = self.api.create_cliente_rapido(nombre=nombre, telefono=tel, email=email)
            QMessageBox.information(
                self,
                "Cliente creado",
                f'Cliente "{creado["nombre"]}" registrado correctamente (ID #{creado["id_usuario"]}).',
            )
            self.nombre_input.clear()
            self.tel_input.clear()
            self.email_input.clear()
            self.refresh_all()
        except ApiClientError as exc:
            self._handle_error(exc)

    def _handle_error(self, exc: ApiClientError) -> None:
        if exc.status_code == 401:
            self.on_unauthorized()
            return
        QMessageBox.critical(self, "Error de API", exc.message)
