"""Ventana principal de la Consola de Escritorio Vicia2 (PySide6)."""
from __future__ import annotations

from datetime import datetime

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from .api_client import Vicia2ApiClient
from .views.agenda_view import AgendaView
from .views.catalogo_view import CatalogoView
from .views.clientes_view import ClientesView
from .views.perfil_view import PerfilView

DIAS_ES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
MESES_ES = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]


def _fecha_hoy_es() -> str:
    now = datetime.now()
    return f"{DIAS_ES[now.weekday()]}, {now.day} de {MESES_ES[now.month - 1]} de {now.year}"


def _initials(nombre: str) -> str:
    parts = (nombre or "V2").strip().split()
    return "".join(p[0].upper() for p in parts[:2]) or "V2"


class MainWindow(QMainWindow):
    PAGE_TITLES = [
        ("Agenda diaria y reservas", "Control en tiempo real y alta rápida en recepción"),
        ("Gestión de servicios", "Catálogo gaming, tarifas, salas y estado activo"),
        ("Directorio de clientes", "Jugadores registrados y fichas rápidas de mostrador"),
        ("Mi perfil de personal", "Datos de cuenta y seguridad"),
    ]

    def __init__(self, api: Vicia2ApiClient, on_logout):
        super().__init__()
        self.api = api
        self.on_logout = on_logout
        self.setWindowTitle("Salón Gaming Vicia2 — Consola de Recepción")
        self.resize(1380, 840)
        self._build_ui()
        self._switch_page(0)

    def _build_ui(self) -> None:
        central = QWidget()
        self.setCentralWidget(central)
        outer = QHBoxLayout(central)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        # --- Sidebar fija ---
        sidebar = QFrame()
        sidebar.setObjectName("Sidebar")
        sidebar.setFixedWidth(250)
        sb = QVBoxLayout(sidebar)
        sb.setContentsMargins(16, 18, 16, 16)
        sb.setSpacing(6)

        brand_row = QHBoxLayout()
        brand_row.setSpacing(10)
        badge = QLabel("V2")
        badge.setObjectName("BrandBadge")
        badge.setFixedSize(40, 40)
        badge.setAlignment(Qt.AlignmentFlag.AlignCenter)
        brand_col = QVBoxLayout()
        brand_col.setSpacing(0)
        brand_title = QLabel("Vicia<span style='color:#6200EA;'>2</span>")
        brand_title.setObjectName("BrandTitle")
        brand_sub = QLabel("Consola de Recepción")
        brand_sub.setObjectName("Muted")
        brand_col.addWidget(brand_title)
        brand_col.addWidget(brand_sub)
        brand_row.addWidget(badge)
        brand_row.addLayout(brand_col)
        brand_row.addStretch()
        sb.addLayout(brand_row)

        sb.addSpacing(18)

        lbl_menu = QLabel("NAVEGACIÓN")
        lbl_menu.setStyleSheet("color: #9CA3AF; font-size: 10px; font-weight: 700; padding-left: 8px;")
        sb.addWidget(lbl_menu)

        self.nav_buttons: list[QPushButton] = []
        nav_items = [
            "Agenda diaria",
            "Gestión de servicios",
            "Clientes",
            "Mi perfil",
        ]
        for idx, label in enumerate(nav_items):
            btn = QPushButton(label)
            btn.setObjectName("NavButton")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _=False, i=idx: self._switch_page(i))
            self.nav_buttons.append(btn)
            sb.addWidget(btn)

        sb.addStretch()

        info_box = QFrame()
        info_box.setStyleSheet(
            "background-color: #F5F0FF; border: 1px solid #DDD6FE; border-radius: 12px;"
        )
        ib = QVBoxLayout(info_box)
        ib.setContentsMargins(12, 10, 12, 10)
        ib.setSpacing(3)
        lbl_i1 = QLabel("Agenda única compartida")
        lbl_i1.setStyleSheet("font-weight: 700; color: #6200EA; font-size: 12px;")
        lbl_i2 = QLabel("Sincronizada en tiempo real con la aplicación móvil Android.")
        lbl_i2.setWordWrap(True)
        lbl_i2.setStyleSheet("color: #52525B; font-size: 11px;")
        ib.addWidget(lbl_i1)
        ib.addWidget(lbl_i2)
        sb.addWidget(info_box)

        sb.addSpacing(10)

        # Tarjeta usuario conectado
        user_box = QFrame()
        user_box.setStyleSheet(
            "background-color: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 12px;"
        )
        ub = QHBoxLayout(user_box)
        ub.setContentsMargins(10, 10, 10, 10)
        ub.setSpacing(10)

        self.avatar_badge = QLabel("AD")
        self.avatar_badge.setObjectName("AvatarBadge")
        self.avatar_badge.setFixedSize(34, 34)
        self.avatar_badge.setAlignment(Qt.AlignmentFlag.AlignCenter)

        self.user_label = QLabel("")
        self.user_label.setWordWrap(True)
        self.user_label.setStyleSheet("font-size: 12px; color: #1F2937;")

        ub.addWidget(self.avatar_badge)
        ub.addWidget(self.user_label, 1)
        sb.addWidget(user_box)

        btn_logout = QPushButton("Cerrar sesión")
        btn_logout.setObjectName("DangerButton")
        btn_logout.setCursor(Qt.CursorShape.PointingHandCursor)
        btn_logout.clicked.connect(self._confirm_logout)
        sb.addWidget(btn_logout)

        outer.addWidget(sidebar)

        # --- Columna derecha: TopBar + Contenido ---
        right_col = QWidget()
        rc = QVBoxLayout(right_col)
        rc.setContentsMargins(0, 0, 0, 0)
        rc.setSpacing(0)

        topbar = QFrame()
        topbar.setObjectName("TopBar")
        topbar.setFixedHeight(66)
        tb = QHBoxLayout(topbar)
        tb.setContentsMargins(24, 10, 24, 10)

        title_col = QVBoxLayout()
        title_col.setSpacing(1)
        self.header_title = QLabel("")
        self.header_title.setObjectName("Title")
        self.header_subtitle = QLabel("")
        self.header_subtitle.setObjectName("Muted")
        title_col.addWidget(self.header_title)
        title_col.addWidget(self.header_subtitle)
        tb.addLayout(title_col)
        tb.addStretch()

        date_lbl = QLabel(_fecha_hoy_es())
        date_lbl.setStyleSheet("color: #4B5563; font-size: 12px; font-weight: 600; margin-right: 10px;")
        status_pill = QLabel("● Servidor conectado")
        status_pill.setObjectName("StatusOnline")
        tb.addWidget(date_lbl)
        tb.addWidget(status_pill)
        rc.addWidget(topbar)

        body = QWidget()
        bw = QVBoxLayout(body)
        bw.setContentsMargins(22, 18, 22, 18)
        bw.setSpacing(12)

        self.stack = QStackedWidget()
        self.agenda_view = AgendaView(self.api, self._handle_unauthorized)
        self.catalogo_view = CatalogoView(self.api, self._handle_unauthorized)
        self.clientes_view = ClientesView(self.api, self._handle_unauthorized)
        self.perfil_view = PerfilView(
            self.api, self._handle_unauthorized, self._refresh_user_badge
        )

        self.stack.addWidget(self.agenda_view)
        self.stack.addWidget(self.catalogo_view)
        self.stack.addWidget(self.clientes_view)
        self.stack.addWidget(self.perfil_view)
        bw.addWidget(self.stack, 1)

        rc.addWidget(body, 1)
        outer.addWidget(right_col, 1)
        self._refresh_user_badge()

    def _refresh_user_badge(self) -> None:
        u = self.api.usuario or {}
        nombre = u.get("nombre", "Personal")
        rol = u.get("rol", "")
        self.avatar_badge.setText(_initials(nombre))
        self.user_label.setText(f"<b>{nombre}</b><br><span style='color:#6B7280;'>{rol}</span>")

    def _switch_page(self, index: int) -> None:
        self.stack.setCurrentIndex(index)
        title, sub = self.PAGE_TITLES[index]
        self.header_title.setText(title)
        self.header_subtitle.setText(sub)

        for i, btn in enumerate(self.nav_buttons):
            btn.setProperty("active", "true" if i == index else "false")
            btn.style().unpolish(btn)
            btn.style().polish(btn)

        if index == 0:
            self.agenda_view.refresh_all()
        elif index == 1:
            self.catalogo_view.refresh_all()
        elif index == 2:
            self.clientes_view.refresh_all()
        elif index == 3:
            self.perfil_view.refresh_all()

    def _confirm_logout(self) -> None:
        self.api.logout()
        self.on_logout()

    def _handle_unauthorized(self) -> None:
        QMessageBox.warning(
            self,
            "Sesión expirada",
            "Tu sesión ha caducado. Vuelve a iniciar sesión.",
        )
        self.api.logout()
        self.on_logout()
