@echo off
chcp 65001 >nul
cd /d "%~dp0"

where python >nul 2>nul
if not %errorlevel%==0 (
    echo [错误] 未检测到 Python，请先安装 Python 3.10 及以上版本并勾选 Add Python to PATH。
    pause
    exit /b 1
)

python -c "import fastapi, uvicorn, httpx" >nul 2>nul
if not %errorlevel%==0 (
    echo 首次运行，正在自动安装依赖 ^(fastapi, uvicorn, httpx^)...
    python -m pip install -r "%~dp0requirements.txt"
    if not %errorlevel%==0 (
        echo [错误] 依赖安装失败，请手动执行: pip install -r requirements.txt
        pause
        exit /b 1
    )
)

where pythonw >nul 2>nul
if %errorlevel%==0 (
    start "" pythonw "%~dp0launcher.py" %*
) else (
    start "" python "%~dp0launcher.py" %*
)
