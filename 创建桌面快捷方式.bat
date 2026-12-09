@echo off
setlocal
set "APP_DIR=%~dp0"
if "%APP_DIR:~-1%"=="\" set "APP_DIR=%APP_DIR:~0,-1%"

rem Pure ASCII on purpose: Chinese text is built from char codes inside PowerShell.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$dir = '%APP_DIR%';" ^
  "$pyw = (Get-Command pythonw -ErrorAction SilentlyContinue).Source;" ^
  "if (-not $pyw) { $pyw = (Get-Command python -ErrorAction SilentlyContinue).Source };" ^
  "if (-not $pyw) { Write-Host '[ERROR] Python not found. Please install Python 3.10+'; exit 1 };" ^
  "$name = -join ([char[]](0x559C,0x8336,0x5E93,0x5B58,0x76D1,0x63A7));" ^
  "$desktop = [Environment]::GetFolderPath('Desktop');" ^
  "$lnk = Join-Path $desktop ($name + '.lnk');" ^
  "$sh = New-Object -ComObject WScript.Shell;" ^
  "$sc = $sh.CreateShortcut($lnk);" ^
  "$sc.TargetPath = $pyw;" ^
  "$sc.Arguments = '\"' + (Join-Path $dir 'launcher.py') + '\"';" ^
  "$sc.WorkingDirectory = $dir;" ^
  "$sc.IconLocation = (Join-Path $dir 'static\app.ico');" ^
  "$sc.Description = $name;" ^
  "$sc.Save();" ^
  "Write-Host ('Shortcut created: ' + $lnk)"

pause
