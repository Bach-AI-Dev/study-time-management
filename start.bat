@echo off
chcp 65001 >nul
cd /d "%~dp0"

REM Biên dịch
call build.bat
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Bien dich that bai!
    pause
    exit /b 1
)

REM Dừng pause sau build
timeout /t 1 /nobreak >nul

REM Mở browser
start http://localhost:8080

REM Chạy server
echo.
echo ========================================
echo   PRODUCTIVITY MANAGER - RUNNING
echo ========================================
echo [*] Server dang chay tren http://localhost:8080
echo [*] Nhan Ctrl+C trong cua so nay de dung server
echo ========================================
echo.

output\main.exe