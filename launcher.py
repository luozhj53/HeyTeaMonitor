from __future__ import annotations

import argparse
import json
import os
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DEFAULT_PORT = 18765


def ensure_stdio() -> None:
    """Fix pythonw.exe where sys.stdout / sys.stderr are None (prevents uvicorn logging crash)."""
    log_path = DATA_DIR / "server.log"
    if sys.stdout is None or sys.stderr is None:
        log_file = open(log_path, "a", encoding="utf-8", buffering=1)
        if sys.stdout is None:
            sys.stdout = log_file
        if sys.stderr is None:
            sys.stderr = log_file


def check_existing_service(port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=0.8) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
            return bool(data.get("ok") and data.get("service") == "heytea-monitor")
    except Exception:
        return False


def is_port_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) != 0


def pick_port(preferred: int = DEFAULT_PORT) -> int:
    for p in range(preferred, preferred + 30):
        if is_port_free(p):
            return p
    return preferred


def find_chromium_browser() -> str | None:
    candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    local_app = os.environ.get("LOCALAPPDATA", "")
    if local_app:
        candidates.extend(
            [
                os.path.join(local_app, r"Microsoft\Edge\Application\msedge.exe"),
                os.path.join(local_app, r"Google\Chrome\Application\chrome.exe"),
            ]
        )
    for path in candidates:
        if os.path.exists(path):
            return path
    return None


def open_app_window(url: str) -> None:
    browser = find_chromium_browser()
    if browser:
        profile_dir = str(DATA_DIR / "app_window_profile")
        try:
            subprocess.Popen(
                [
                    browser,
                    f"--app={url}",
                    "--window-size=1340,860",
                    f"--user-data-dir={profile_dir}",
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                close_fds=True,
            )
            return
        except Exception:
            pass
    webbrowser.open(url)


def wait_and_open(port: int) -> None:
    url = f"http://127.0.0.1:{port}"
    deadline = time.time() + 12.0
    while time.time() < deadline:
        if check_existing_service(port):
            open_app_window(url)
            return
        time.sleep(0.15)
    open_app_window(url)


def main() -> None:
    ensure_stdio()

    parser = argparse.ArgumentParser(description="喜茶门店库存监控启动器")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--no-open", action="store_true", help="只启动本地服务，不自动弹窗")
    args = parser.parse_args()

    os.chdir(BASE_DIR)
    if str(BASE_DIR) not in sys.path:
        sys.path.insert(0, str(BASE_DIR))

    # If already running on preferred port, just bring up the window and exit.
    if check_existing_service(args.port):
        if not args.no_open:
            open_app_window(f"http://127.0.0.1:{args.port}")
        return

    port = pick_port(args.port)

    if not args.no_open:
        threading.Thread(target=wait_and_open, args=(port,), daemon=True).start()

    import uvicorn
    import app as heytea_app

    uvicorn.run(
        heytea_app.app,
        host="127.0.0.1",
        port=port,
        log_level="warning",
        access_log=False,
    )


if __name__ == "__main__":
    main()
