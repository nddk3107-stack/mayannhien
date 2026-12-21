@echo off
chcp 65001 >nul
title May An Nhien Hotel - Khoi dong he thong
cd /d "%~dp0"

echo ==================================================
echo   MAY AN NHIEN HOTEL - KHOI CHAY HE THONG
echo ==================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [LOI] Khong tim thay Node.js. Vui long cai dat Node.js ^>= 22.13.0 truoc.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [0/2] Dang cai dat thu vien ^(npm install^)...
  call npm install
  if errorlevel 1 (
    echo [LOI] Cai dat thu vien that bai.
    pause
    exit /b 1
  )
)

echo Dang giai phong cong 3001 va 5175 (neu dang bi chiem)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3001 " ^| findstr "LISTENING"') do (
  taskkill /F /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5175 " ^| findstr "LISTENING"') do (
  taskkill /F /PID %%a >nul 2>&1
)
timeout /t 1 /nobreak >nul

echo [1/2] Dang khoi dong Backend API ^(http://localhost:3001^)...
start "May An Nhien - API (3001)" cmd /k "cd /d ""%~dp0"" && npm run dev:api"

echo [2/2] Dang khoi dong Frontend Vite ^(http://localhost:5175^)...
start "May An Nhien - Web (5175)" cmd /k "cd /d ""%~dp0"" && npm run dev:vite"

timeout /t 3 /nobreak >nul
start "" "http://localhost:5175"

echo.
echo Da khoi dong xong!
echo - Web: http://localhost:5175
echo - API: http://localhost:3001
echo Dong 2 cua so API va Web de tat server.
echo.
pause
