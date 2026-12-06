@echo off
chcp 65001 >nul
set "APP_DIR=%~dp0"
if "%APP_DIR:~-1%"=="\" set "APP_DIR=%APP_DIR:~0,-1%"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$dir = '%APP_DIR%';" ^
  "$pyw = (Get-Command pythonw -ErrorAction SilentlyContinue).Source;" ^
  "if (-not $pyw) { $pyw = (Get-Command python -ErrorAction SilentlyContinue).Source };" ^
  "if (-not $pyw) { Write-Host '[错误] 未检测到 Python，请先安装 Python 3.10+'; exit 1 };" ^
  "$desktop = [Environment]::GetFolderPath('Desktop');" ^
  "$lnk = Join-Path $desktop '喜茶库存监控.lnk';" ^
  "$sh = New-Object -ComObject WScript.Shell;" ^
  "$sc = $sh.CreateShortcut($lnk);" ^
  "$sc.TargetPath = $pyw;" ^
  "$sc.Arguments = '\"' + (Join-Path $dir 'launcher.py') + '\"';" ^
  "$sc.WorkingDirectory = $dir;" ^
  "$sc.IconLocation = (Join-Path $dir 'static\app.ico');" ^
  "$sc.Description = '喜茶门店库存监控（一键启动）';" ^
  "$sc.Save();" ^
  "Write-Host ('已创建桌面快捷方式: ' + $lnk)"

pause
