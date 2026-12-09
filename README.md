# HeyTeaMonitor

一个简单的门店商品状态查询与变更记录小工具，支持 Windows、macOS、Linux、Android 与 iPhone。

## 简介

- 支持按地区浏览门店公开的商品在售与售罄状态。
- 支持添加少量常去门店，按自定义时间间隔查看关注商品的上架变化。
- 仅做只读状态展示，不涉及账号登录、下单或任何交易操作。

## 使用方式

### Windows
- 在 **[Releases](https://github.com/luozhj53/HeyTeaMonitor/releases)** 下载 Windows 压缩包并解压（需 Python 3.10+），双击 `启动喜茶库存监控.bat` 即可运行；如需桌面图标可双击 `创建桌面快捷方式.bat`。

### macOS
- 确保已安装 Python 3.10+，双击 `macos/启动喜茶库存监控.command` 自动配置环境并打开窗口；双击 `macos/创建桌面应用.command` 可在桌面生成独立应用图标（可拖入 Dock）。

### Linux
- 确保已安装 Python 3.10+（Debian/Ubuntu 需包含 `python3-venv`），运行 `./linux/start.sh` 启动；运行 `./linux/install-desktop.sh` 可注册系统应用菜单与桌面快捷方式。无桌面服务器环境下会自动进入命令行监听模式。

### Android
- 在 **[Releases](https://github.com/luozhj53/HeyTeaMonitor/releases)** 下载 APK 直接安装（Android 8.0+）。如需后台保持运行，可在系统设置中允许通知与后台运行权限。

### iPhone（iOS）
- **独立运行（无需电脑）**：在 App Store 安装免费应用 **Scriptable**，导入仓库中的 `ios/HeyTeaMonitor-Scriptable.js` 即可直接打开使用（可配合系统「快捷指令」添加到主屏幕）。
- **Safari 主屏幕模式（局域网）**：在电脑或 Linux 上加 `--lan` 参数启动服务（例如 `./linux/start.sh --lan` 或 `./macos/启动喜茶库存监控.command --lan`），iPhone 使用 Safari 打开提示的局域网地址并选择「添加到主屏幕」。

## 免责声明

本项目仅用于个人技术学习与日常查询便利，与任何品牌方均无关联。请勿高频请求或用于任何商业及违规用途，因不当使用产生的任何问题由使用者自行承担。如涉及权益问题，请联系作者删除。
