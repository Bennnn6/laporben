@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.venv" (echo Jalankan pasang.bat dulu. & pause & exit /b 1)
rem Penanda ini hanya ada kalau pemasangan selesai, dan berbeda kalau ada komponen baru.
fc /b "frontend\package-lock.json" "frontend\node_modules\.terpasang" >nul 2>nul
if errorlevel 1 (echo Ada komponen yang belum terpasang. Jalankan pasang.bat dulu. & pause & exit /b 1)
set "NEXT_TELEMETRY_DISABLED=1"

start "LaporBen API" /D "%CD%\backend" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --port 8000 --reload"
start "LaporBen Web" /D "%CD%\frontend" cmd /k "npm run dev"

echo Menunggu server siap...
timeout /t 8 /nobreak >nul
start "" http://localhost:3000
