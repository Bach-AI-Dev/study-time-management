@echo off
chcp 65001 >nul
cls
echo ========================================
echo   PRODUCTIVITY MANAGER - BUILD
echo ========================================
echo.

REM Dừng process cũ
echo [1/4] Dang dung process cu...
taskkill /IM main.exe /F 2>nul >nul
timeout /t 1 /nobreak >nul

REM Xóa file cũ
echo [2/4] Xoa file cu...
if exist output\main.exe del /F /Q output\main.exe 2>nul

REM Biên dịch
echo [3/4] Dang bien dich...
g++ -std=c++17 -pthread -D_WIN32_WINNT=0x0A00 main.cpp -o output/main.exe -lws2_32 -static-libgcc -static-libstdc++

if %ERRORLEVEL% EQU 0 (
    echo [4/4] Bien dich thanh cong!
    echo.
    cls
    color 0A
    echo ========================================
    echo   BUILD SUCCESSFUL - READY TO RUN
    echo ========================================
) else (
    echo.
    color 0C
    echo ========================================
    echo   BUILD FAILED - CHECK ERRORS ABOVE
    echo ========================================
    pause
    color 07
    exit /b 1
)

REM Không hiển thị pause ở build.bat
REM vì start.bat sẽ xử lý