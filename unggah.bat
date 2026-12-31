@echo off
setlocal
cd /d "%~dp0"
set "REPO=https://Bennnn6@github.com/Bennnn6/laporben.git"

where git >nul 2>nul || set "PATH=%PATH%;D:\Git\cmd;C:\Program Files\Git\cmd"
where git >nul 2>nul || (echo Git belum terpasang. Unduh di https://git-scm.com/download/win & goto gagal)

if exist ".git" goto kirim
echo Menyiapkan riwayat kode...
git init -q -b main
if errorlevel 1 goto gagal
git config core.autocrlf false
git config user.name "Bennnn6"
git config user.email "281671170+Bennnn6@users.noreply.github.com"
git remote add origin "%REPO%"
if exist ".cache\riwayat.bundle" (
  git fetch -q ".cache\riwayat.bundle" main
) else (
  git fetch -q origin main
)
if errorlevel 1 goto gagal
git reset -q FETCH_HEAD
if errorlevel 1 goto gagal

:kirim
rem File lama yang sudah diganti. Kalau tertinggal, web gagal dibangun.
for %%F in (landing\linked-demo landing\before-after form\block-editor form\chapters-form form\format-form form\identity-form form\marked-textarea form\references-form form\table-editor preview\inline preview\report-preview) do if exist "frontend\components\%%F.tsx" del "frontend\components\%%F.tsx"
git add -A
git diff --cached --quiet
if not errorlevel 1 goto unggah
echo.
echo File yang berubah:
git --no-pager diff --cached --name-status
echo.
set "PESAN=Perbarui LaporBen"
set /p "PESAN=Tulis catatan perubahan, lalu Enter: "
set "PESAN=%PESAN:"='%"
git commit -q -m "%PESAN%"
if errorlevel 1 goto gagal

:unggah
echo Mengunggah ke GitHub Bennnn6. Kalau browser terbuka, masuk dengan akun Bennnn6.
git push -u origin main
if errorlevel 1 goto gagal

echo.
echo Selesai. Lihat di https://github.com/Bennnn6/laporben
pause
exit /b 0

:gagal
echo.
echo Unggahan berhenti. Baca pesan di atas.
pause
exit /b 1
