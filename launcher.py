from __future__ import annotations

import argparse
import json
import os
import platform
import shutil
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
    """Fix pythonw.exe / GUI-launched processes where stdout/stderr may be None."""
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


def _is_virtual_or_local_ip(ip: str) -> bool:
    if not ip or ip.startswith("127.") or ip.startswith("169.254.") or ip == "0.0.0.0":
        return True
    # Exclude Clash/Mihomo/VPN TUN fake-ip ranges (198.18.0.0/15)
    if ip.startswith("198.18.") or ip.startswith("198.19."):
        return True
    return False


def _lan_priority(ip: str) -> int:
    if ip.startswith("192.168."):
        return 0
    if ip.startswith("10."):
        return 1
    parts = ip.split(".")
    if len(parts) == 4 and parts[0] == "172":
        try:
            second = int(parts[1])
            if 16 <= second <= 31:
                return 2
        except ValueError:
            pass
    return 3


def get_lan_ip() -> str | None:
    """Detect primary physical LAN IPv4 address, skipping VPN/TUN fake-ip interfaces."""
    candidates: list[str] = []

    # 1. Hostname-resolved IPv4 addresses (covers Windows / macOS / Linux Wi-Fi & Ethernet)
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if not _is_virtual_or_local_ip(ip) and ip not in candidates:
                candidates.append(ip)
    except OSError:
        pass

    # 2. UDP route probes toward common LAN gateways & public DNS
    for target in ("192.168.1.1", "192.168.0.1", "10.0.0.1", "223.5.5.5", "8.8.8.8"):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.connect((target, 53))
                ip = s.getsockname()[0]
                if not _is_virtual_or_local_ip(ip) and ip not in candidates:
                    candidates.append(ip)
        except OSError:
            continue

    if not candidates:
        return None
    candidates.sort(key=_lan_priority)
    return candidates[0]


def has_gui_environment() -> bool:
    sys_name = platform.system()
    if sys_name in ("Windows", "Darwin"):
        return True
    return bool(os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY"))


def find_chromium_browser() -> str | None:
    sys_name = platform.system()

    if sys_name == "Windows":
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

    if sys_name == "Darwin":
        candidates = [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
            os.path.expanduser("~/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
            os.path.expanduser("~/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
        ]
        for path in candidates:
            if os.path.exists(path):
                return path
        return None

    # Linux / BSD
    for cmd in (
        "google-chrome",
        "google-chrome-stable",
        "chromium",
        "chromium-browser",
        "microsoft-edge",
        "microsoft-edge-stable",
        "brave-browser",
    ):
        found = shutil.which(cmd)
        if found:
            return found
    return None


def open_app_window(url: str) -> None:
    if not has_gui_environment():
        return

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
                start_new_session=(platform.system() != "Windows"),
            )
            return
        except Exception:
            pass

    sys_name = platform.system()
    try:
        if sys_name == "Darwin":
            subprocess.Popen(["open", url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return
        if sys_name == "Linux" and shutil.which("xdg-open"):
            subprocess.Popen(["xdg-open", url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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

    parser = argparse.ArgumentParser(description="HeyTeaMonitor 跨平台启动器")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="监听端口（默认 18765）")
    parser.add_argument("--host", type=str, default=None, help="监听地址（默认 127.0.0.1）")
    parser.add_argument("--lan", action="store_true", help="开启局域网访问（监听 0.0.0.0，供 iPhone/其他设备访问）")
    parser.add_argument("--no-open", action="store_true", help="仅启动服务，不自动打开窗口")
    args = parser.parse_args()

    os.chdir(BASE_DIR)
    if str(BASE_DIR) not in sys.path:
        sys.path.insert(0, str(BASE_DIR))

    headless = not has_gui_environment()
    should_open = (not args.no_open) and (not headless)

    # Auto-enable LAN binding on headless Linux servers unless host explicitly specified
    bind_host = args.host or ("0.0.0.0" if (args.lan or headless) else "127.0.0.1")

    if check_existing_service(args.port):
        if should_open:
            open_app_window(f"http://127.0.0.1:{args.port}")
        else:
            print(f"[HeyTeaMonitor] 服务已在端口 {args.port} 运行: http://127.0.0.1:{args.port}")
        return

    port = pick_port(args.port)
    lan_ip = get_lan_ip() if bind_host == "0.0.0.0" else None

    os.environ["HEYTEA_LISTEN_HOST"] = bind_host
    os.environ["HEYTEA_LISTEN_PORT"] = str(port)
    if lan_ip:
        os.environ["HEYTEA_LAN_IP"] = lan_ip

    print(f"[HeyTeaMonitor] 本机访问: http://127.0.0.1:{port}")
    if bind_host == "0.0.0.0":
        if lan_ip:
            print(f"[HeyTeaMonitor] 手机 / 局域网访问: http://{lan_ip}:{port}/mobile/")
        else:
            print(f"[HeyTeaMonitor] 局域网访问已开启（端口 {port}），请使用本机局域网 IP 访问 /mobile/")

    if should_open:
        threading.Thread(target=wait_and_open, args=(port,), daemon=True).start()

    import uvicorn
    import app as heytea_app

    uvicorn.run(
        heytea_app.app,
        host=bind_host,
        port=port,
        log_level="warning",
        access_log=False,
    )


if __name__ == "__main__":
    main()
