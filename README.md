# HeyTeaMonitor

一个简单的门店商品状态查询与变更记录小工具，支持 Windows、macOS、Linux、Android 与 iPhone。

## 简介

- 支持按地区浏览门店公开的商品在售与售罄状态。
- 支持添加少量常去门店，按自定义时间间隔查看关注商品的上架变化。
- 仅做只读状态展示，不涉及账号登录、下单或任何交易操作。

## 下载与使用

前往 **[Releases](https://github.com/luozhj53/HeyTeaMonitor/releases)** 页面下载对应平台文件：

- **Windows（`-windows.zip`）**：解压后双击 `启动喜茶库存监控.bat` 运行（需 Python 3.10+）；可选双击 `创建桌面快捷方式.bat` 生成桌面图标。
- **macOS（`-macos.zip`）**：解压后双击 `macos/启动喜茶库存监控.command` 自动配置环境并运行（需 Python 3.10+）；可选双击 `macos/创建桌面应用.command` 在桌面生成独立应用图标。
- **Linux（`-linux.tar.gz`）**：解压后运行 `./linux/start.sh` 启动（需 Python 3.10+，Debian/Ubuntu 需包含 `python3-venv`）；运行 `./linux/install-desktop.sh` 可注册系统应用菜单与桌面快捷方式。
- **Android（`-android.apk`）**：直接安装使用（Android 8.0+）。如需后台保持运行，可在系统设置中允许通知与后台运行权限。
- **iPhone（`-iphone-scriptable.js` / Safari）**：
  - 独立使用：在 App Store 安装免费应用 **Scriptable**，导入脚本即可直接运行（可配合「快捷指令」添加到主屏幕）。
  - 局域网网页模式：在电脑或 Linux 启动脚本后加 `--lan` 参数，iPhone 用 Safari 打开提示的局域网地址并选择「添加到主屏幕」。

## 免责声明

本项目仅用于个人技术学习与日常查询便利，与任何品牌方均无关联。请勿高频请求或用于任何商业及违规用途，因不当使用产生的任何问题由使用者自行承担。如涉及权益问题，请联系作者删除。
