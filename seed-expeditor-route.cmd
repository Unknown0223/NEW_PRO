@echo off
chcp 65001 >nul
echo [1/1] Dastavchik kunlik marshrut (GPS + picking + parol)...
cd /d "%~dp0backend"
set SEED_TENANT_SLUG=aksit
set SEED_EXPEDITOR_LOGIN=4445
set SEED_PASSWORD=Parol123!
call npm run seed:expeditor-daily-route
if errorlevel 1 (
  echo.
  echo Xato. Backend .env DATABASE_URL va DB tayyormi?
  pause
  exit /b 1
)
echo.
echo Mobil: .\run-mobile.cmd  — slug=aksit login=4445  (parol: SEED_PASSWORD, default Parol123!)
pause
