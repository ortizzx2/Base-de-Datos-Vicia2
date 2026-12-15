"""Punto de entrada de la aplicación de escritorio Vicia2 (PySide6)."""
from __future__ import annotations

import sys

from PySide6.QtWidgets import QApplication, QDialog

from .api_client import Vicia2ApiClient
from .login_dialog import LoginDialog
from .main_window import MainWindow
from .styles import VICIA2_QSS


def main() -> int:
    app = QApplication(sys.argv)
    app.setApplicationName("Salón Gaming Vicia2")
    app.setStyleSheet(VICIA2_QSS)

    api = Vicia2ApiClient()
    window_holder: dict[str, MainWindow | None] = {"win": None}

    def run_flow() -> bool:
        login = LoginDialog(api)
        if login.exec() != QDialog.DialogCode.Accepted:
            return False

        def handle_logout() -> None:
            win = window_holder["win"]
            if win is not None:
                win.close()
                window_holder["win"] = None
            if not run_flow():
                app.quit()

        win = MainWindow(api, on_logout=handle_logout)
        window_holder["win"] = win
        win.show()
        return True

    if not run_flow():
        api.close()
        return 0

    code = app.exec()
    api.close()
    return code


if __name__ == "__main__":
    raise SystemExit(main())
