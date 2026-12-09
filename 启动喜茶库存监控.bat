@echo off
setlocal
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python not found. Please install Python 3.10+ and check "Add Python to PATH".
    pause
    exit /b 1
)

python -c "import fastapi, uvicorn, httpx" >nul 2>nul
if errorlevel 1 (
    echo First run: installing dependencies ^(fastapi, uvicorn, httpx^)...
    python -m pip install -r "%~dp0requirements.txt"
    if errorlevel 1 (
        echo [ERROR] Install failed. Please run: pip install -r requirements.txt
        pause
        exit /b 1
    )
)

where pythonw >nul 2>nul
if errorlevel 1 (
    start "" python "%~dp0launcher.py" %*
) else (
    start "" pythonw "%~dp0launcher.py" %*
)
