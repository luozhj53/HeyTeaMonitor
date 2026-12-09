#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

pick_python() {
  local cand
  for cand in \
    /opt/homebrew/bin/python3 \
    /usr/local/bin/python3 \
    /Library/Frameworks/Python.framework/Versions/Current/bin/python3 \
    "$(command -v python3 2>/dev/null || true)"; do
    if [ -n "$cand" ] && [ -x "$cand" ]; then
      if "$cand" -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 10) else 1)' 2>/dev/null; then
        echo "$cand"
        return 0
      fi
    fi
  done
  return 1
}

PY_BIN="$(pick_python || true)"
if [ -z "$PY_BIN" ]; then
  echo "[错误] 未找到 Python 3.10 及以上版本。"
  echo "请通过 Homebrew 安装: brew install python"
  echo "或前往 https://www.python.org/downloads/macos/ 下载安装。"
  read -r -p "按回车键退出..."
  exit 1
fi

VENV_DIR="$ROOT_DIR/.venv"
VENV_PY="$VENV_DIR/bin/python"

if [ ! -x "$VENV_PY" ]; then
  echo "[HeyTeaMonitor] 首次运行，正在创建独立虚拟环境 (.venv)..."
  "$PY_BIN" -m venv "$VENV_DIR"
fi

if ! "$VENV_PY" -c "import fastapi, uvicorn, httpx" 2>/dev/null; then
  echo "[HeyTeaMonitor] 正在安装依赖 (fastapi, uvicorn, httpx)..."
  "$VENV_PY" -m pip install --upgrade pip >/dev/null 2>&1 || true
  "$VENV_PY" -m pip install -r "$ROOT_DIR/requirements.txt"
fi

mkdir -p "$ROOT_DIR/data"

LAN_MODE=0
for arg in "$@"; do
  if [ "$arg" = "--lan" ]; then
    LAN_MODE=1
  fi
done

if [ "$LAN_MODE" -eq 1 ]; then
  echo "[HeyTeaMonitor] 正在以局域网模式启动（可供同 Wi-Fi 下 iPhone Safari 访问）..."
  exec "$VENV_PY" "$ROOT_DIR/launcher.py" "$@"
else
  nohup "$VENV_PY" "$ROOT_DIR/launcher.py" "$@" >> "$ROOT_DIR/data/server.log" 2>&1 &
  sleep 1
  echo "[HeyTeaMonitor] 已在后台启动并打开窗口，本终端可直接关闭。"
fi
