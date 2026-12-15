"""Vista 1: Consola de Agenda Diaria en Vista Dividida (Split-View)."""
from __future__ import annotations

from typing import Any

from PySide6.QtCore import QDate, Qt
from PySide6.QtGui import QColor
from PySide6.QtWidgets import (
    QCheckBox,
    QComboBox,
    QDateEdit,
    QFrame,
    QHBoxLayout,
    QHeaderView,
    QInputDialog,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QScrollArea,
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
    format_estado,
    format_hora,
    format_origen,
    normalizar_telefono_e164,
)
from ..styles import apply_card_shadow, make_badge_widget


class AgendaView(QWidget):
    def __init__(self, api: Vicia2ApiClient, on_unauthorized, parent=None):
        super().__init__(parent)
        self.api = api
        self.on_unauthorized = on_unauthorized

        self.reservas: list[dict[str, Any]] = []
        self.servicios_activos: list[dict[str, Any]] = []
        self.clientes: list[dict[str, Any]] = []
        self.franjas_libres: list[dict[str, Any]] = []
        self.selected_reserva: dict[str, Any] | None = None

        self._build_ui()

    def _build_ui(self) -> None:
        layout = QVBoxLayout(self)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(12)

        # --- KPIs del día ---
        kpi_row = QHBoxLayout()
        kpi_row.setSpacing(10)
        self.kpi_total = self._make_kpi_card("Reservas del día", "0", accent="#6200EA")
        self.kpi_activas = self._make_kpi_card("Pend. / Confirmadas", "0", accent="#4F46E5")
        self.kpi_completadas = self._make_kpi_card("Completadas", "0", accent="#059669")
        self.kpi_canceladas = self._make_kpi_card("Canceladas", "0", accent="#E11D48")
        self.kpi_ingresos = self._make_kpi_card("Ingresos estimados", "0,00 €", primary=True)

        for card in (
            self.kpi_total,
            self.kpi_activas,
            self.kpi_completadas,
            self.kpi_canceladas,
            self.kpi_ingresos,
        ):
            kpi_row.addWidget(card)
        layout.addLayout(kpi_row)

        # --- Barra de filtros ---
        filter_card = QFrame()
        filter_card.setObjectName("Card")
        fl = QHBoxLayout(filter_card)
        fl.setContentsMargins(14, 10, 14, 10)
        fl.setSpacing(8)

        btn_hoy = QPushButton("Hoy")
        btn_hoy.setObjectName("SoftButton")
        btn_hoy.clicked.connect(lambda: self._set_date(QDate.currentDate()))

        btn_manana = QPushButton("Mañana")
        btn_manana.clicked.connect(lambda: self._set_date(QDate.currentDate().addDays(1)))

        self.date_edit = QDateEdit(QDate.currentDate())
        self.date_edit.setCalendarPopup(True)
        self.date_edit.setDisplayFormat("yyyy-MM-dd")
        self.date_edit.dateChanged.connect(self._on_date_changed)

        self.search_input = QLineEdit()
        self.search_input.setPlaceholderText("Buscar por código, cliente o teléfono...")
        self.search_input.returnPressed.connect(self.refresh_reservas)

        self.estado_combo = QComboBox()
        self.estado_combo.addItem("Todos los estados", "")
        self.estado_combo.addItem("Pendiente", "PENDIENTE")
        self.estado_combo.addItem("Confirmada", "CONFIRMADA")
        self.estado_combo.addItem("Completada", "COMPLETADA")
        self.estado_combo.addItem("Cancelada", "CANCELADA")
        self.estado_combo.currentIndexChanged.connect(self.refresh_reservas)

        btn_refresh = QPushButton("Actualizar")
        btn_refresh.clicked.connect(self.refresh_all)

        fl.addWidget(btn_hoy)
        fl.addWidget(btn_manana)
        fl.addWidget(self.date_edit)
        fl.addWidget(self.search_input, 1)
        fl.addWidget(self.estado_combo)
        fl.addWidget(btn_refresh)
        layout.addWidget(filter_card)

        # --- Split View: Tabla a la izquierda, Panel de gestión fijo a la derecha ---
        splitter = QSplitter(Qt.Orientation.Horizontal)
        splitter.setHandleWidth(10)

        # Tabla agenda
        left_container = QFrame()
        left_container.setObjectName("Card")
        apply_card_shadow(left_container)
        left_layout = QVBoxLayout(left_container)
        left_layout.setContentsMargins(14, 14, 14, 14)

        lbl_agenda = QLabel("Agenda del día (selecciona una fila para gestionarla)")
        lbl_agenda.setObjectName("SectionTitle")
        left_layout.addWidget(lbl_agenda)

        self.table = QTableWidget(0, 8)
        self.table.setAlternatingRowColors(True)
        self.table.setShowGrid(False)
        self.table.setHorizontalHeaderLabels(
            ["Hora", "Código", "Cliente", "Servicio", "Sala", "Estado", "Origen", "Importe"]
        )
        self.table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        self.table.setSelectionMode(QTableWidget.SelectionMode.SingleSelection)
        self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.table.verticalHeader().setVisible(False)
        self.table.verticalHeader().setDefaultSectionSize(42)
        self.table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.table.horizontalHeader().setSectionResizeMode(0, QHeaderView.ResizeMode.ResizeToContents)
        self.table.horizontalHeader().setSectionResizeMode(1, QHeaderView.ResizeMode.ResizeToContents)
        self.table.horizontalHeader().setSectionResizeMode(5, QHeaderView.ResizeMode.ResizeToContents)
        self.table.horizontalHeader().setSectionResizeMode(7, QHeaderView.ResizeMode.ResizeToContents)
        self.table.itemSelectionChanged.connect(self._on_row_selected)
        left_layout.addWidget(self.table)

        splitter.addWidget(left_container)

        # Panel derecho con scroll
        right_scroll = QScrollArea()
        right_scroll.setWidgetResizable(True)
        right_panel = QWidget()
        right_layout = QVBoxLayout(right_panel)
        right_layout.setContentsMargins(0, 0, 2, 0)
        right_layout.setSpacing(12)

        # Tarjeta A: Gestión de reserva seleccionada
        manage_card = QFrame()
        manage_card.setObjectName("Card")
        apply_card_shadow(manage_card)
        ml = QVBoxLayout(manage_card)
        ml.setContentsMargins(16, 14, 16, 14)
        ml.setSpacing(8)

        lbl_m = QLabel("Gestión de reserva seleccionada")
        lbl_m.setObjectName("SectionTitle")
        ml.addWidget(lbl_m)

        self.detail_label = QLabel("Selecciona una reserva de la tabla para ver su detalle y cambiar su estado.")
        self.detail_label.setWordWrap(True)
        self.detail_label.setObjectName("Muted")
        ml.addWidget(self.detail_label)

        actions_row = QHBoxLayout()
        self.btn_confirmar = QPushButton("Confirmar")
        self.btn_confirmar.setObjectName("PrimaryButton")
        self.btn_confirmar.setEnabled(False)
        self.btn_confirmar.clicked.connect(lambda: self._change_status("CONFIRMADA"))

        self.btn_completar = QPushButton("Completada")
        self.btn_completar.setObjectName("SuccessButton")
        self.btn_completar.setEnabled(False)
        self.btn_completar.clicked.connect(lambda: self._change_status("COMPLETADA"))

        self.btn_cancelar = QPushButton("Cancelar")
        self.btn_cancelar.setObjectName("DangerButton")
        self.btn_cancelar.setEnabled(False)
        self.btn_cancelar.clicked.connect(self._cancel_selected)

        actions_row.addWidget(self.btn_confirmar)
        actions_row.addWidget(self.btn_completar)
        actions_row.addWidget(self.btn_cancelar)
        ml.addLayout(actions_row)
        right_layout.addWidget(manage_card)

        # Tarjeta B: Alta rápida (Recepción / Teléfono)
        create_card = QFrame()
        create_card.setObjectName("Card")
        apply_card_shadow(create_card)
        cl = QVBoxLayout(create_card)
        cl.setContentsMargins(16, 14, 16, 14)
        cl.setSpacing(8)

        lbl_c = QLabel("Nueva reserva (Recepción / Teléfono)")
        lbl_c.setObjectName("SectionTitle")
        cl.addWidget(lbl_c)

        cl.addWidget(QLabel("Canal / Origen"))
        self.origen_combo = QComboBox()
        self.origen_combo.addItem("Presencial (Recepción)", "RECEPCION")
        self.origen_combo.addItem("Teléfono", "TELEFONO")
        cl.addWidget(self.origen_combo)

        cl.addWidget(QLabel("Servicio"))
        self.servicio_combo = QComboBox()
        self.servicio_combo.currentIndexChanged.connect(self._load_disponibilidad)
        cl.addWidget(self.servicio_combo)

        cl.addWidget(QLabel("Sala y franja libre (en tiempo real)"))
        self.franja_combo = QComboBox()
        cl.addWidget(self.franja_combo)

        self.chk_rapido = QCheckBox("Alta rápida de cliente nuevo (pendiente de registro)")
        self.chk_rapido.toggled.connect(self._toggle_cliente_mode)
        cl.addWidget(self.chk_rapido)

        self.cliente_combo = QComboBox()
        cl.addWidget(self.cliente_combo)

        self.rapido_nombre = QLineEdit()
        self.rapido_nombre.setPlaceholderText("Nombre completo del cliente")
        self.rapido_nombre.hide()
        cl.addWidget(self.rapido_nombre)

        self.rapido_telefono = QLineEdit()
        self.rapido_telefono.setPlaceholderText("Teléfono (+34611223344 o 9 dígitos)")
        self.rapido_telefono.hide()
        cl.addWidget(self.rapido_telefono)

        self.btn_registrar = QPushButton("+ Registrar reserva confirmada")
        self.btn_registrar.setObjectName("PrimaryButton")
        self.btn_registrar.clicked.connect(self._create_reserva)
        cl.addSpacing(4)
        cl.addWidget(self.btn_registrar)

        right_layout.addWidget(create_card)
        right_layout.addStretch()

        right_scroll.setWidget(right_panel)
        splitter.addWidget(right_scroll)
        splitter.setSizes([760, 390])
        layout.addWidget(splitter, 1)

    def _make_kpi_card(
        self, title: str, value: str, primary: bool = False, accent: str = "#6200EA"
    ) -> QFrame:
        card = QFrame()
        card.setObjectName("KpiPrimary" if primary else "KpiCard")
        if not primary:
            card.setStyleSheet(
                f"QFrame#KpiCard {{ background-color: #FFFFFF; border: 1px solid #E6E8F0;"
                f"border-top: 3px solid {accent}; border-radius: 14px; }}"
            )
        apply_card_shadow(card, blur=16, alpha=18)
        v = QVBoxLayout(card)
        v.setContentsMargins(16, 12, 16, 12)
        v.setSpacing(3)
        lbl_t = QLabel(title)
        lbl_t.setStyleSheet(
            "font-size: 11px; font-weight: 700; color: rgba(255,255,255,0.88);"
            if primary
            else "font-size: 11px; font-weight: 700; color: #64748B;"
        )
        lbl_v = QLabel(value)
        lbl_v.setStyleSheet("font-size: 22px; font-weight: 800;")
        v.addWidget(lbl_t)
        v.addWidget(lbl_v)
        card.value_label = lbl_v  # type: ignore[attr-defined]
        return card

    def _set_date(self, qdate: QDate) -> None:
        self.date_edit.setDate(qdate)

    def _on_date_changed(self) -> None:
        self.refresh_reservas()
        self._load_disponibilidad()

    def _toggle_cliente_mode(self, checked: bool) -> None:
        self.cliente_combo.setVisible(not checked)
        self.rapido_nombre.setVisible(checked)
        self.rapido_telefono.setVisible(checked)

    def refresh_all(self) -> None:
        try:
            self.servicios_activos = self.api.list_servicios(incluir_inactivos=False)
            self.clientes = self.api.list_clientes()
        except ApiClientError as exc:
            self._handle_error(exc)
            return

        self.servicio_combo.blockSignals(True)
        self.servicio_combo.clear()
        for s in self.servicios_activos:
            label = f"[{s['zona']}] {s['nombre']} ({s['duracion_min']}m · {s['precio_orientativo']:.2f} €)"
            self.servicio_combo.addItem(label, s["id_servicio"])
        self.servicio_combo.blockSignals(False)

        self.cliente_combo.clear()
        for c in self.clientes:
            tag = " [Pendiente]" if c.get("pendiente_registro") else ""
            self.cliente_combo.addItem(f"{c['nombre']} · {c.get('telefono', '')}{tag}", c["id_usuario"])

        self.refresh_reservas()
        self._load_disponibilidad()

    def refresh_reservas(self) -> None:
        fecha = self.date_edit.date().toString("yyyy-MM-dd")
        q = self.search_input.text().strip() or None
        estado = self.estado_combo.currentData() or None

        try:
            self.reservas = self.api.list_reservas(
                fecha=fecha, q=q, estado=estado, incluir_canceladas=True
            )
        except ApiClientError as exc:
            self._handle_error(exc)
            return

        # KPIs
        total = len(self.reservas)
        activas = sum(1 for r in self.reservas if r["estado"] in ("PENDIENTE", "CONFIRMADA"))
        completadas = sum(1 for r in self.reservas if r["estado"] == "COMPLETADA")
        canceladas = sum(1 for r in self.reservas if r["estado"] == "CANCELADA")
        ingresos = sum(
            float(r.get("precio_aplicado", 0))
            for r in self.reservas
            if r["estado"] != "CANCELADA"
        )

        self.kpi_total.value_label.setText(str(total))  # type: ignore[attr-defined]
        self.kpi_activas.value_label.setText(str(activas))  # type: ignore[attr-defined]
        self.kpi_completadas.value_label.setText(str(completadas))  # type: ignore[attr-defined]
        self.kpi_canceladas.value_label.setText(str(canceladas))  # type: ignore[attr-defined]
        self.kpi_ingresos.value_label.setText(f"{ingresos:.2f} €")  # type: ignore[attr-defined]

        # Poblar tabla
        self.table.setRowCount(len(self.reservas))
        for row_idx, r in enumerate(self.reservas):
            hora_txt = f"{format_hora(r['inicio'])} - {format_hora(r['fin'])}"
            cliente_nombre = r["cliente"]["nombre"]
            if r["cliente"].get("pendiente_registro"):
                cliente_nombre += " (Pend.)"
            values = [
                hora_txt,
                r["codigo_ref"],
                cliente_nombre,
                r["servicio"]["nombre"],
                r["sala"]["nombre"],
                format_estado(r["estado"]),
                format_origen(r["origen"]),
                f"{float(r['precio_aplicado']):.2f} €",
            ]
            for col_idx, val in enumerate(values):
                if col_idx == 5:
                    estado_up = r["estado"].upper()
                    badge_colors = {
                        "CONFIRMADA": ("#F0E6FF", "#6200EA", "#DDD6FE"),
                        "COMPLETADA": ("#ECFDF5", "#047857", "#A7F3D0"),
                        "CANCELADA": ("#FFF1F2", "#BE123C", "#FECDD3"),
                        "PENDIENTE": ("#FFFBEB", "#B45309", "#FDE68A"),
                    }
                    bg, fg, bd = badge_colors.get(estado_up, ("#F4F4F5", "#3F3F46", "#E4E4E7"))
                    self.table.setCellWidget(row_idx, col_idx, make_badge_widget(val, bg, fg, bd))
                    continue
                item = QTableWidgetItem(val)
                if col_idx == 1:
                    item.setForeground(QColor("#6200EA"))
                self.table.setItem(row_idx, col_idx, item)

        self.selected_reserva = None
        self._update_detail_panel()

    def _load_disponibilidad(self) -> None:
        self.franja_combo.clear()
        self.franjas_libres = []
        id_servicio = self.servicio_combo.currentData()
        if not id_servicio:
            return
        fecha = self.date_edit.date().toString("yyyy-MM-dd")
        try:
            disp = self.api.get_disponibilidad(int(id_servicio), fecha)
        except ApiClientError as exc:
            self._handle_error(exc)
            return

        for sala in disp:
            for f in sala.get("franjas", []):
                if f.get("libre"):
                    entry = {
                        "id_sala": sala["id_sala"],
                        "sala": sala["sala"],
                        "inicio": f["inicio"],
                        "fin": f["fin"],
                    }
                    self.franjas_libres.append(entry)
                    self.franja_combo.addItem(
                        f"{sala['sala']} · {format_hora(f['inicio'])} - {format_hora(f['fin'])}",
                        entry,
                    )

        if not self.franjas_libres:
            self.franja_combo.addItem("Sin franjas libres para esta fecha", None)

    def _on_row_selected(self) -> None:
        rows = self.table.selectionModel().selectedRows()
        if not rows:
            self.selected_reserva = None
        else:
            idx = rows[0].row()
            self.selected_reserva = self.reservas[idx] if 0 <= idx < len(self.reservas) else None
        self._update_detail_panel()

    def _update_detail_panel(self) -> None:
        r = self.selected_reserva
        if not r:
            self.detail_label.setText(
                "Selecciona una reserva de la tabla para ver su detalle y cambiar su estado."
            )
            self.detail_label.setObjectName("Muted")
            self.btn_confirmar.setEnabled(False)
            self.btn_completar.setEnabled(False)
            self.btn_cancelar.setEnabled(False)
            return

        estado = r["estado"].upper()
        pend_txt = " (Pendiente de registro)" if r["cliente"].get("pendiente_registro") else ""
        info = (
            f"<b>{r['codigo_ref']}</b> · {format_estado(estado)} ({format_origen(r['origen'])})<br>"
            f"<b>Cliente:</b> {r['cliente']['nombre']}{pend_txt} · {r['cliente'].get('telefono', '')}<br>"
            f"<b>Sesión:</b> {r['servicio']['nombre']} en {r['sala']['nombre']}<br>"
            f"<b>Horario:</b> {format_hora(r['inicio'])} - {format_hora(r['fin'])} "
            f"({r['duracion_aplicada_min']} min) · <b>{float(r['precio_aplicado']):.2f} €</b>"
        )
        if r.get("motivo_cancelacion"):
            info += f"<br><span style='color:#BE123C;'><b>Motivo cancelación:</b> {r['motivo_cancelacion']}</span>"

        self.detail_label.setText(info)
        self.detail_label.setStyleSheet("color: #18181B; font-size: 12.5px;")
        self.btn_confirmar.setEnabled(estado == "PENDIENTE")
        self.btn_completar.setEnabled(estado == "CONFIRMADA")
        self.btn_cancelar.setEnabled(estado in ("PENDIENTE", "CONFIRMADA"))

    def _change_status(self, nuevo_estado: str) -> None:
        if not self.selected_reserva:
            return
        try:
            self.api.cambiar_estado_reserva(self.selected_reserva["id_reserva"], nuevo_estado)
            QMessageBox.information(
                self,
                "Reserva actualizada",
                f"La reserva {self.selected_reserva['codigo_ref']} pasó a {format_estado(nuevo_estado)}.",
            )
            self.refresh_reservas()
        except ApiClientError as exc:
            self._handle_error(exc)

    def _cancel_selected(self) -> None:
        if not self.selected_reserva:
            return
        motivo, ok = QInputDialog.getText(
            self,
            "Cancelar reserva",
            f"Indica el motivo de cancelación para {self.selected_reserva['codigo_ref']}:",
        )
        if not ok:
            return
        if not motivo.strip():
            QMessageBox.warning(self, "Motivo obligatorio", "Debes indicar un motivo de cancelación.")
            return
        try:
            self.api.cancelar_reserva(self.selected_reserva["id_reserva"], motivo.strip())
            QMessageBox.information(
                self,
                "Reserva cancelada",
                f"Reserva {self.selected_reserva['codigo_ref']} cancelada y franja liberada.",
            )
            self.refresh_reservas()
            self._load_disponibilidad()
        except ApiClientError as exc:
            self._handle_error(exc)

    def _create_reserva(self) -> None:
        id_servicio = self.servicio_combo.currentData()
        slot = self.franja_combo.currentData()
        origen = self.origen_combo.currentData() or "RECEPCION"

        if not id_servicio or not slot:
            QMessageBox.warning(self, "Faltan datos", "Selecciona un servicio y una franja libre.")
            return

        try:
            if self.chk_rapido.isChecked():
                nombre = self.rapido_nombre.text().strip()
                tel = normalizar_telefono_e164(self.rapido_telefono.text())
                if not nombre or not es_telefono_e164_valido(tel):
                    QMessageBox.warning(
                        self,
                        "Datos del cliente",
                        "Introduce nombre y teléfono válido (ej. +34611223344 o 9 dígitos).",
                    )
                    return
                nuevo_cli = self.api.create_cliente_rapido(nombre=nombre, telefono=tel)
                id_usuario = nuevo_cli["id_usuario"]
            else:
                id_usuario = self.cliente_combo.currentData()
                if not id_usuario:
                    QMessageBox.warning(self, "Cliente requerido", "Selecciona un cliente existente.")
                    return

            creada = self.api.create_reserva(
                id_servicio=int(id_servicio),
                inicio=slot["inicio"],
                id_sala=slot["id_sala"],
                id_usuario=int(id_usuario),
                origen=origen,
            )
            QMessageBox.information(
                self,
                "Reserva registrada",
                f"Reserva {creada['codigo_ref']} confirmada en {creada['sala']['nombre']}.",
            )
            self.rapido_nombre.clear()
            self.rapido_telefono.clear()
            self.chk_rapido.setChecked(False)
            self.refresh_all()
        except ApiClientError as exc:
            self._handle_error(exc)

    def _handle_error(self, exc: ApiClientError) -> None:
        if exc.status_code == 401:
            self.on_unauthorized()
            return
        QMessageBox.critical(self, "Error de API", exc.message)
