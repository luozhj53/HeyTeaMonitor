#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

pick_python() {
  local cand
  for cand in python3.13 python3.12 python3.11 python3.10 python3; do
    if command -v "$cand" >/dev/null 2>&1; then
      if "$cand" -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 10) else 1)' 2>/dev/null; then
        command -v "$cand"
        return 0
      fi
    fi
  done
  return 1
}

PY_BIN="$(pick_python || true)"
if [ -z "$PY_BIN" ]; then
  echo "[错误] 未找到 Python 3.10 及以上版本，请先安装 python3 (>= 3.10)。" >&2
  exit 1
fi

VENV_DIR="$ROOT_DIR/.venv"
VENV_PY="$VENV_DIR/bin/python"

if [ ! -x "$VENV_PY" ]; then
  echo "[HeyTeaMonitor] 首次运行，正在创建虚拟环境 (.venv)..."
  if ! "$PY_BIN" -m venv "$VENV_DIR"; then
    echo "[错误] 创建虚拟环境失败。Debian/Ubuntu 请先执行: sudo apt install python3-venv" >&2
    exit 1
  fi
fi

if ! "$VENV_PY" -c "import fastapi, uvicorn, httpx" 2>/dev/null; then
  echo "[HeyTeaMonitor] 正在安装依赖 (fastapi, uvicorn, httpx)..."
  "$VENV_PY" -m pip install -r "$ROOT_DIR/requirements.txt"
fi

mkdir -p "$ROOT_DIR/data"

FOREGROUND=0
if [ -z "${DISPLAY:-}" ] && [ -z "${WAYLAND_DISPLAY:-}" ]; then
  FOREGROUND=1
fi
for arg in "$@"; do
  if [ "$arg" = "--lan" ] || [ "$arg" = "--no-open" ] || [ "$arg" = "--foreground" ]; then
    FOREGROUND=1
  fi
done

FILTERED_ARGS=()
for arg in "$@"; do
  if [ "$arg" != "--foreground" ]; then
    FILTERED_ARGS+=("$arg")
  fi
done

if [ "$FOREGROUND" -eq 1 ]; then
  exec "$VENV_PY" "$ROOT_DIR/launcher.py" ${FILTERED_ARGS[@]+"${FILTERED_ARGS[@]}"}
else
  nohup "$VENV_PY" "$ROOT_DIR/launcher.py" ${FILTERED_ARGS[@]+"${FILTERED_ARGS[@]}"} >> "$ROOT_DIR/data/server.log" 2>&1 &
  echo "[HeyTeaMonitor] 已在后台启动。"
fi
