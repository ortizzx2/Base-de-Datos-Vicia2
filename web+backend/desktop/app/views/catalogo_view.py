"""Vista 2: Gestión de Servicios (Tabla maestra + Panel lateral de edición)."""
from __future__ import annotations

from typing import Any

from PySide6.QtCore import Qt
from PySide6.QtGui import QColor
from PySide6.QtWidgets import (
    QCheckBox,
    QComboBox,
    QDoubleSpinBox,
    QFrame,
    QHBoxLayout,
    QHeaderView,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QScrollArea,
    QSpinBox,
    QSplitter,
    QTableWidget,
    QTableWidgetItem,
    QTextEdit,
    QVBoxLayout,
    QWidget,
)

from ..api_client import ApiClientError, Vicia2ApiClient
from ..styles import apply_card_shadow, make_badge_widget


class CatalogoView(QWidget):
    def __init__(self, api: Vicia2ApiClient, on_unauthorized, parent=None):
        super().__init__(parent)
        self.api = api
        self.on_unauthorized = on_unauthorized

        self.servicios: list[dict[str, Any]] = []
        self.zonas: list[dict[str, Any]] = []
        self.todas_salas: list[dict[str, Any]] = []
        self.sala_checks: dict[int, QCheckBox] = {}
        self.editing_id: int | None = None

        self._build_ui()

    def _build_ui(self) -> None:
        root = QVBoxLayout(self)
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(12)

        top_bar = QHBoxLayout()
        title = QLabel("Gestión del Catálogo de Servicios")
        title.setObjectName("Title")
        top_bar.addWidget(title)
        top_bar.addStretch()

        btn_refresh = QPushButton("Actualizar")
        btn_refresh.clicked.connect(self.refresh_all)
        btn_new = QPushButton("+ Nuevo servicio")
        btn_new.setObjectName("PrimaryButton")
        btn_new.clicked.connect(self._reset_form)
        top_bar.addWidget(btn_refresh)
        top_bar.addWidget(btn_new)
        root.addLayout(top_bar)

        splitter = QSplitter(Qt.Orientation.Horizontal)
        splitter.setHandleWidth(10)

        # Izquierda: tabla maestra
        left_card = QFrame()
        left_card.setObjectName("Card")
        apply_card_shadow(left_card)
        ll = QVBoxLayout(left_card)
        ll.setContentsMargins(14, 14, 14, 14)

        self.table = QTableWidget(0, 7)
        self.table.setAlternatingRowColors(True)
        self.table.setShowGrid(False)
        self.table.setHorizontalHeaderLabels(
            ["ID", "Zona", "Servicio", "Duración", "Precio", "Asignación", "Estado"]
        )
        self.table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        self.table.setSelectionMode(QTableWidget.SelectionMode.SingleSelection)
        self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.table.verticalHeader().setVisible(False)
        self.table.verticalHeader().setDefaultSectionSize(42)
        self.table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.table.horizontalHeader().setSectionResizeMode(0, QHeaderView.ResizeMode.ResizeToContents)
        self.table.horizontalHeader().setSectionResizeMode(6, QHeaderView.ResizeMode.ResizeToContents)
        self.table.itemSelectionChanged.connect(self._on_selected)
        ll.addWidget(self.table)

        btn_row = QHBoxLayout()
        self.btn_toggle_activo = QPushButton("Activar / Desactivar seleccionado")
        self.btn_toggle_activo.setObjectName("SoftButton")
        self.btn_toggle_activo.setEnabled(False)
        self.btn_toggle_activo.clicked.connect(self._toggle_selected)
        btn_row.addWidget(self.btn_toggle_activo)
        btn_row.addStretch()
        ll.addLayout(btn_row)

        splitter.addWidget(left_card)

        # Derecha: formulario contiguo
        right_scroll = QScrollArea()
        right_scroll.setWidgetResizable(True)
        form_card = QFrame()
        form_card.setObjectName("Card")
        apply_card_shadow(form_card)
        fl = QVBoxLayout(form_card)
        fl.setContentsMargins(16, 14, 16, 14)
        fl.setSpacing(8)

        self.form_title = QLabel("Nuevo servicio")
        self.form_title.setObjectName("SectionTitle")
        fl.addWidget(self.form_title)

        fl.addWidget(QLabel("Zona"))
        self.zona_combo = QComboBox()
        fl.addWidget(self.zona_combo)

        fl.addWidget(QLabel("Nombre del servicio"))
        self.nombre_input = QLineEdit()
        self.nombre_input.setPlaceholderText("Ej: Bootcamp LAN 5v5")
        fl.addWidget(self.nombre_input)

        fl.addWidget(QLabel("Descripción"))
        self.desc_input = QTextEdit()
        self.desc_input.setFixedHeight(64)
        fl.addWidget(self.desc_input)

        num_row = QHBoxLayout()
        d_col = QVBoxLayout()
        d_col.addWidget(QLabel("Duración (min)"))
        self.duracion_spin = QSpinBox()
        self.duracion_spin.setRange(15, 480)
        self.duracion_spin.setSingleStep(15)
        self.duracion_spin.setValue(60)
        d_col.addWidget(self.duracion_spin)

        p_col = QVBoxLayout()
        p_col.addWidget(QLabel("Precio orientativo (€)"))
        self.precio_spin = QDoubleSpinBox()
        self.precio_spin.setRange(0.0, 999.0)
        self.precio_spin.setDecimals(2)
        self.precio_spin.setSingleStep(1.0)
        self.precio_spin.setValue(15.0)
        p_col.addWidget(self.precio_spin)

        num_row.addLayout(d_col)
        num_row.addLayout(p_col)
        fl.addLayout(num_row)

        fl.addWidget(QLabel("Asignación de sala"))
        self.asig_combo = QComboBox()
        self.asig_combo.addItem("CLIENTE (el jugador elige sala)", "CLIENTE")
        self.asig_combo.addItem("AUTOMATICA (asigna puesto libre)", "AUTOMATICA")
        fl.addWidget(self.asig_combo)

        fl.addWidget(QLabel("Salas compatibles (mínimo una)"))
        self.salas_container = QVBoxLayout()
        fl.addLayout(self.salas_container)

        save_row = QHBoxLayout()
        self.btn_save = QPushButton("Guardar servicio")
        self.btn_save.setObjectName("PrimaryButton")
        self.btn_save.clicked.connect(self._save_servicio)
        save_row.addWidget(self.btn_save)
        fl.addSpacing(6)
        fl.addLayout(save_row)
        fl.addStretch()

        right_scroll.setWidget(form_card)
        splitter.addWidget(right_scroll)
        splitter.setSizes([720, 400])
        root.addWidget(splitter, 1)

    def refresh_all(self) -> None:
        try:
            self.servicios = self.api.list_servicios(incluir_inactivos=True)
            self.zonas = self.api.list_zonas()
        except ApiClientError as exc:
            self._handle_error(exc)
            return

        # Reconstruir combo de zonas
        self.zona_combo.clear()
        for z in self.zonas:
            self.zona_combo.addItem(z["nombre"], z["id_zona"])

        # Reconstruir checkboxes de salas disponibles
        salas_map: dict[int, dict[str, Any]] = {}
        for s in self.servicios:
            for sl in s.get("salas", []):
                salas_map[sl["id_sala"]] = sl
        self.todas_salas = sorted(salas_map.values(), key=lambda x: x["id_sala"])

        while self.salas_container.count():
            item = self.salas_container.takeAt(0)
            if item.widget():
                item.widget().deleteLater()
        self.sala_checks.clear()
        for sl in self.todas_salas:
            cb = QCheckBox(f"{sl['nombre']} (Sala #{sl['id_sala']})")
            self.sala_checks[sl["id_sala"]] = cb
            self.salas_container.addWidget(cb)

        # Poblar tabla
        self.table.setRowCount(len(self.servicios))
        for row_idx, s in enumerate(self.servicios):
            activo = bool(s.get("activo", True))
            vals = [
                str(s["id_servicio"]),
                s.get("zona", ""),
                s["nombre"],
                f"{s['duracion_min']} min",
                f"{float(s['precio_orientativo']):.2f} €",
                s.get("asignacion_sala", "CLIENTE"),
                "ACTIVO" if activo else "INACTIVO",
            ]
            for col_idx, val in enumerate(vals):
                if col_idx == 6:
                    bg, fg, bd = (
                        ("#ECFDF5", "#047857", "#A7F3D0")
                        if activo
                        else ("#F4F4F5", "#52525B", "#E4E4E7")
                    )
                    self.table.setCellWidget(row_idx, col_idx, make_badge_widget(val, bg, fg, bd))
                    continue
                item = QTableWidgetItem(val)
                self.table.setItem(row_idx, col_idx, item)

        self._reset_form()

    def _on_selected(self) -> None:
        rows = self.table.selectionModel().selectedRows()
        if not rows:
            self.btn_toggle_activo.setEnabled(False)
            return
        idx = rows[0].row()
        if not (0 <= idx < len(self.servicios)):
            return
        s = self.servicios[idx]
        self.editing_id = s["id_servicio"]
        self.form_title.setText(f"Editar servicio #{s['id_servicio']}")
        self.btn_toggle_activo.setEnabled(True)
        self.btn_toggle_activo.setText(
            "Desactivar servicio" if s.get("activo") else "Activar servicio"
        )

        z_idx = self.zona_combo.findData(s["id_zona"])
        if z_idx >= 0:
            self.zona_combo.setCurrentIndex(z_idx)
        self.nombre_input.setText(s["nombre"])
        self.desc_input.setPlainText(s.get("descripcion") or "")
        self.duracion_spin.setValue(int(s["duracion_min"]))
        self.precio_spin.setValue(float(s["precio_orientativo"]))
        a_idx = self.asig_combo.findData(s.get("asignacion_sala", "CLIENTE"))
        if a_idx >= 0:
            self.asig_combo.setCurrentIndex(a_idx)

        assigned = {sl["id_sala"] for sl in s.get("salas", [])}
        for sid, cb in self.sala_checks.items():
            cb.setChecked(sid in assigned)

    def _reset_form(self) -> None:
        self.editing_id = None
        self.table.clearSelection()
        self.btn_toggle_activo.setEnabled(False)
        self.btn_toggle_activo.setText("Activar / Desactivar seleccionado")
        self.form_title.setText("Nuevo servicio")
        self.nombre_input.clear()
        self.desc_input.clear()
        self.duracion_spin.setValue(60)
        self.precio_spin.setValue(15.0)
        self.asig_combo.setCurrentIndex(0)
        for idx, cb in enumerate(self.sala_checks.values()):
            cb.setChecked(idx == 0)

    def _save_servicio(self) -> None:
        id_zona = self.zona_combo.currentData()
        nombre = self.nombre_input.text().strip()
        salas_sel = [sid for sid, cb in self.sala_checks.items() if cb.isChecked()]

        if not id_zona or not nombre:
            QMessageBox.warning(self, "Faltan datos", "Indica zona y nombre del servicio.")
            return
        if not salas_sel:
            QMessageBox.warning(self, "Salas requeridas", "Marca al menos una sala compatible.")
            return

        payload = {
            "id_zona": int(id_zona),
            "nombre": nombre,
            "descripcion": self.desc_input.toPlainText().strip() or None,
            "duracion_min": int(self.duracion_spin.value()),
            "precio_orientativo": float(self.precio_spin.value()),
            "asignacion_sala": self.asig_combo.currentData() or "CLIENTE",
            "salas": salas_sel,
        }

        try:
            if self.editing_id is not None:
                self.api.update_servicio(self.editing_id, payload)
                QMessageBox.information(self, "Servicio actualizado", f'"{nombre}" guardado.')
            else:
                self.api.create_servicio(payload)
                QMessageBox.information(self, "Servicio creado", f'"{nombre}" añadido al catálogo.')
            self.refresh_all()
        except ApiClientError as exc:
            self._handle_error(exc)

    def _toggle_selected(self) -> None:
        if self.editing_id is None:
            return
        target = next((s for s in self.servicios if s["id_servicio"] == self.editing_id), None)
        if not target:
            return
        nuevo = not bool(target.get("activo", True))
        try:
            self.api.toggle_servicio_activo(self.editing_id, nuevo)
            QMessageBox.information(
                self,
                "Estado actualizado",
                f'Servicio "{target["nombre"]}" {"activado" if nuevo else "desactivado"}.',
            )
            self.refresh_all()
        except ApiClientError as exc:
            self._handle_error(exc)

    def _handle_error(self, exc: ApiClientError) -> None:
        if exc.status_code == 401:
            self.on_unauthorized()
            return
        QMessageBox.critical(self, "Error de API", exc.message)
