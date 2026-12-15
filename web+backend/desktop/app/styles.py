"""Hoja de estilos QSS moderna y utilidades visuales para Salón Gaming Vicia2."""
from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtGui import QColor
from PySide6.QtWidgets import QGraphicsDropShadowEffect, QHBoxLayout, QLabel, QWidget

VICIA2_QSS = """
* {
    outline: 0;
}

QWidget {
    font-family: "Segoe UI", "Inter", Arial, sans-serif;
    font-size: 13px;
    color: #18181B;
}

QMainWindow, QDialog {
    background-color: #F4F5F9;
}

QFrame#Sidebar {
    background-color: #FFFFFF;
    border-right: 1px solid #E5E7EB;
}

QFrame#TopBar {
    background-color: #FFFFFF;
    border-bottom: 1px solid #E5E7EB;
}

QFrame#Card {
    background-color: #FFFFFF;
    border: 1px solid #E6E8F0;
    border-radius: 14px;
}

QFrame#KpiCard {
    background-color: #FFFFFF;
    border: 1px solid #E6E8F0;
    border-radius: 14px;
}

QFrame#KpiPrimary {
    background-color: qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #6200EA, stop:1 #8E62FA);
    border: none;
    border-radius: 14px;
}

QFrame#KpiPrimary QLabel {
    color: #FFFFFF;
}

QLabel#BrandBadge {
    background-color: qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #6200EA, stop:1 #8E62FA);
    color: #FFFFFF;
    font-size: 16px;
    font-weight: 800;
    border-radius: 12px;
}

QLabel#AvatarBadge {
    background-color: #6200EA;
    color: #FFFFFF;
    font-size: 12px;
    font-weight: 700;
    border-radius: 17px;
}

QLabel#StatusOnline {
    background-color: #ECFDF5;
    color: #047857;
    border: 1px solid #A7F3D0;
    border-radius: 12px;
    padding: 4px 10px;
    font-size: 11px;
    font-weight: 600;
}

QLabel#Title {
    font-size: 19px;
    font-weight: 700;
    color: #111827;
}

QLabel#SectionTitle {
    font-size: 14px;
    font-weight: 700;
    color: #111827;
}

QLabel#FieldLabel {
    font-size: 12px;
    font-weight: 600;
    color: #4B5563;
}

QLabel#Muted {
    color: #6B7280;
    font-size: 12px;
}

QLabel#BrandTitle {
    font-size: 18px;
    font-weight: 800;
    color: #111827;
}

QPushButton {
    border-radius: 10px;
    padding: 8px 14px;
    font-weight: 600;
    border: 1px solid #D1D5DB;
    background-color: #FFFFFF;
    color: #374151;
}

QPushButton:hover {
    background-color: #F3F4F6;
    border-color: #9CA3AF;
}

QPushButton:pressed {
    background-color: #E5E7EB;
}

QPushButton:disabled {
    color: #9CA3AF;
    background-color: #F3F4F6;
    border-color: #E5E7EB;
}

QPushButton#PrimaryButton {
    background-color: #6200EA;
    color: #FFFFFF;
    border: none;
    padding: 9px 16px;
}

QPushButton#PrimaryButton:hover {
    background-color: #5000C2;
}

QPushButton#PrimaryButton:pressed {
    background-color: #3F0099;
}

QPushButton#PrimaryButton:disabled {
    background-color: #C4B5FD;
    color: #FFFFFF;
}

QPushButton#SoftButton {
    background-color: #F0E6FF;
    color: #6200EA;
    border: 1px solid #DDD6FE;
}

QPushButton#SoftButton:hover {
    background-color: #E5D4FF;
}

QPushButton#SuccessButton {
    background-color: #059669;
    color: #FFFFFF;
    border: none;
}

QPushButton#SuccessButton:hover {
    background-color: #047857;
}

QPushButton#SuccessButton:disabled {
    background-color: #A7F3D0;
    color: #FFFFFF;
}

QPushButton#DangerButton {
    background-color: #FFF1F2;
    color: #BE123C;
    border: 1px solid #FECDD3;
}

QPushButton#DangerButton:hover {
    background-color: #FFE4E6;
}

QPushButton#DangerButton:disabled {
    background-color: #F9FAFB;
    color: #9CA3AF;
    border-color: #E5E7EB;
}

QPushButton#NavButton {
    text-align: left;
    padding: 11px 14px;
    border: none;
    border-left: 3px solid transparent;
    border-radius: 10px;
    background-color: transparent;
    color: #4B5563;
    font-weight: 600;
    font-size: 13px;
}

QPushButton#NavButton:hover {
    background-color: #F3F4F6;
    color: #111827;
}

QPushButton#NavButton[active="true"] {
    background-color: #F0E6FF;
    color: #6200EA;
    border-left: 3px solid #6200EA;
}

QLineEdit, QComboBox, QDateEdit, QSpinBox, QDoubleSpinBox, QTextEdit {
    background-color: #FFFFFF;
    border: 1px solid #D1D5DB;
    border-radius: 10px;
    padding: 7px 11px;
    color: #111827;
    min-height: 20px;
}

QLineEdit:focus, QComboBox:focus, QDateEdit:focus, QSpinBox:focus, QDoubleSpinBox:focus, QTextEdit:focus {
    border: 2px solid #6200EA;
    background-color: #FFFFFF;
}

QComboBox::drop-down, QDateEdit::drop-down {
    border: none;
    width: 24px;
}

QComboBox QAbstractItemView {
    background-color: #FFFFFF;
    border: 1px solid #E5E7EB;
    selection-background-color: #F0E6FF;
    selection-color: #6200EA;
    padding: 4px;
}

QCheckBox {
    spacing: 8px;
    color: #374151;
    font-weight: 500;
}

QCheckBox::indicator {
    width: 17px;
    height: 17px;
    border-radius: 5px;
    border: 1.5px solid #9CA3AF;
    background-color: #FFFFFF;
}

QCheckBox::indicator:checked {
    background-color: #6200EA;
    border-color: #6200EA;
}

QTableWidget {
    background-color: #FFFFFF;
    alternate-background-color: #FAFAFC;
    border: 1px solid #E6E8F0;
    border-radius: 12px;
    gridline-color: #F1F5F9;
    selection-background-color: #F0E6FF;
    selection-color: #4C1D95;
}

QTableWidget::item {
    padding: 6px 8px;
    border-bottom: 1px solid #F1F5F9;
}

QHeaderView::section {
    background-color: #F8FAFC;
    color: #64748B;
    font-weight: 700;
    font-size: 11px;
    text-transform: uppercase;
    padding: 10px 8px;
    border: none;
    border-bottom: 1px solid #E2E8F0;
}

QScrollArea {
    border: none;
    background: transparent;
}

QScrollBar:vertical {
    background: transparent;
    width: 8px;
    margin: 2px;
}

QScrollBar::handle:vertical {
    background: #CBD5E1;
    border-radius: 4px;
    min-height: 28px;
}

QScrollBar::handle:vertical:hover {
    background: #94A3B8;
}

QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical {
    height: 0px;
}
"""


def apply_card_shadow(widget: QWidget, blur: int = 18, alpha: int = 22) -> None:
    """Añade una sombra suave estilo Material a tarjetas y contenedores."""
    shadow = QGraphicsDropShadowEffect(widget)
    shadow.setBlurRadius(blur)
    shadow.setOffset(0, 3)
    shadow.setColor(QColor(15, 23, 42, alpha))
    widget.setGraphicsEffect(shadow)


def make_badge_widget(text: str, bg: str, fg: str, border: str = "transparent") -> QWidget:
    """Crea una insignia tipo píldora centrada para usar en celdas de tabla."""
    wrapper = QWidget()
    wrapper.setStyleSheet("background: transparent;")
    layout = QHBoxLayout(wrapper)
    layout.setContentsMargins(4, 2, 4, 2)
    layout.setAlignment(Qt.AlignmentFlag.AlignCenter)

    pill = QLabel(text)
    pill.setAlignment(Qt.AlignmentFlag.AlignCenter)
    pill.setStyleSheet(
        f"background-color: {bg}; color: {fg}; border: 1px solid {border};"
        "border-radius: 10px; padding: 3px 10px; font-size: 11px; font-weight: 700;"
    )
    layout.addWidget(pill)
    return wrapper
