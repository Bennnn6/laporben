@echo off
setlocal
cd /d "%~dp0"

rem Semua cache dan file sementara ditaruh di folder proyek, bukan di drive C.
if not exist ".cache\tmp" mkdir ".cache\tmp"
set "npm_config_cache=%CD%\.cache\npm"
set "PIP_CACHE_DIR=%CD%\.cache\pip"
set "TEMP=%CD%\.cache\tmp"
set "TMP=%CD%\.cache\tmp"

where python >nul 2>nul || (echo Python 3.11 atau lebih baru belum terpasang. Unduh di https://www.python.org/downloads/ & goto gagal)
where npm >nul 2>nul || (echo Node.js 22 atau lebih baru belum terpasang. Unduh di https://nodejs.org/ & goto gagal)

rem Pemasangan mengganti file yang sedang dipakai server, jadi server harus ditutup dulu.
netstat -ano | findstr /C:":3000 " /C:":8000 " | findstr /C:"LISTENING" >nul
if not errorlevel 1 (echo LaporBen masih berjalan. Tutup jendela "LaporBen Web" dan "LaporBen API" dulu. & goto gagal)

echo [1/2] Memasang backend...
if not exist "backend\.venv" (python -m venv "backend\.venv" || goto gagal)
"backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements-dev.txt"
if errorlevel 1 goto gagal

echo [2/2] Memasang frontend...
pushd frontend
call npm ci
if errorlevel 1 (popd & goto gagal)
popd
copy /y "frontend\package-lock.json" "frontend\node_modules\.terpasang" >nul

echo.
echo Selesai. Jalankan mulai.bat untuk membuka LaporBen.
pause
exit /b 0

:gagal
echo.
echo Pemasangan berhenti. Baca pesan di atas, lalu jalankan pasang.bat lagi.
pause
exit /b 1
