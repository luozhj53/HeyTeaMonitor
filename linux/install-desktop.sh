#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

chmod +x "$ROOT_DIR/linux/start.sh"

ICON_DIR="$HOME/.local/share/icons/hicolor/192x192/apps"
APP_DIR="$HOME/.local/share/applications"
mkdir -p "$ICON_DIR" "$APP_DIR"

PNG_SRC="$ROOT_DIR/android/res/mipmap-xxxhdpi/ic_launcher.png"
ICON_TARGET="$ICON_DIR/heytea-monitor.png"
if [ -f "$PNG_SRC" ]; then
  cp "$PNG_SRC" "$ICON_TARGET"
fi

DESKTOP_FILE="$APP_DIR/heytea-monitor.desktop"
cat > "$DESKTOP_FILE" << EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=喜茶库存监控
Name[en]=HeyTeaMonitor
Comment=门店商品状态查询与变更记录工具
Exec=/usr/bin/env bash "$ROOT_DIR/linux/start.sh"
Path=$ROOT_DIR
Icon=heytea-monitor
Terminal=false
Categories=Utility;Network;
StartupNotify=true
EOF

chmod +x "$DESKTOP_FILE"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APP_DIR" >/dev/null 2>&1 || true
fi

if [ -d "$HOME/Desktop" ]; then
  cp "$DESKTOP_FILE" "$HOME/Desktop/heytea-monitor.desktop"
  chmod +x "$HOME/Desktop/heytea-monitor.desktop"
  echo "[完成] 已同时创建桌面图标: $HOME/Desktop/heytea-monitor.desktop"
fi

echo "[完成] 已安装应用启动器入口: $DESKTOP_FILE"
