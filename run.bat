@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist output\main.exe (
    echo ========================================
    echo   ERROR
    echo ========================================
    echo File main.exe khong ton tai!
    echo.
    echo Vui long chay start.bat de build + run
    echo.
    pause
    exit /b 1
)

REM Dừng process cũ nếu có
taskkill /IM main.exe /F 2>nul >nul
timeout /t 1 /nobreak >nul

REM Mở browser
start http://localhost:8080

REM Chạy server
cls
color 0A
echo ========================================
echo   PRODUCTIVITY MANAGER - RUNNING
echo ========================================
echo [*] Server dang chay tren http://localhost:8080
echo [*] Browser se mo tu dong
echo [*] Nhan Ctrl+C trong cua so nay de dung server
echo ========================================
echo.

output\main.exe

REM Sau khi server dừng
color 07
cls
echo ========================================
echo   SERVER STOPPED
echo ========================================
pause