#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
APP_PATH="$HOME/Desktop/喜茶库存监控.app"

rm -rf "$APP_PATH"
mkdir -p "$APP_PATH/Contents/MacOS" "$APP_PATH/Contents/Resources"

cat > "$APP_PATH/Contents/Info.plist" << 'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>zh_CN</string>
  <key>CFBundleDisplayName</key>
  <string>喜茶库存监控</string>
  <key>CFBundleExecutable</key>
  <string>HeyTeaMonitor</string>
  <key>CFBundleIdentifier</key>
  <string>com.heytea.monitor.macos</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>喜茶库存监控</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.1.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>LSUIElement</key>
  <false/>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST

# Generate native .icns icon using built-in macOS sips + iconutil if PNG icon exists
PNG_SRC="$ROOT_DIR/android/res/mipmap-xxxhdpi/ic_launcher.png"
if [ -f "$PNG_SRC" ] && command -v sips >/dev/null 2>&1 && command -v iconutil >/dev/null 2>&1; then
  TMP_ICONSET="$(mktemp -d)/AppIcon.iconset"
  mkdir -p "$TMP_ICONSET"
  for sz in 16 32 64 128 256 512; do
    sips -z "$sz" "$sz" "$PNG_SRC" --out "$TMP_ICONSET/icon_${sz}x${sz}.png" >/dev/null 2>&1 || true
    s2=$((sz * 2))
    if [ "$s2" -le 512 ]; then
      sips -z "$s2" "$s2" "$PNG_SRC" --out "$TMP_ICONSET/icon_${sz}x${sz}@2x.png" >/dev/null 2>&1 || true
    fi
  done
  iconutil -c icns "$TMP_ICONSET" -o "$APP_PATH/Contents/Resources/AppIcon.icns" >/dev/null 2>&1 || true
  rm -rf "$(dirname "$TMP_ICONSET")"
fi

cat > "$APP_PATH/Contents/MacOS/HeyTeaMonitor" << EOF
#!/usr/bin/env bash
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:\$PATH"
ROOT_DIR="$ROOT_DIR"
cd "\$ROOT_DIR"

VENV_PY="\$ROOT_DIR/.venv/bin/python"
if [ -x "\$VENV_PY" ] && "\$VENV_PY" -c "import fastapi, uvicorn, httpx" 2>/dev/null; then
  mkdir -p "\$ROOT_DIR/data"
  nohup "\$VENV_PY" "\$ROOT_DIR/launcher.py" >> "\$ROOT_DIR/data/server.log" 2>&1 &
  exit 0
fi

# First-time bootstrap via Terminal so user sees dependency install progress
osascript -e 'tell application "Terminal" to do script "bash \"'"$ROOT_DIR"'/macos/启动喜茶库存监控.command\""'
EOF

chmod +x "$APP_PATH/Contents/MacOS/HeyTeaMonitor"
echo "[完成] 已创建 macOS 桌面应用: $APP_PATH"
echo "直接双击即可无终端窗口启动，也可拖入程序坞 (Dock)。"
