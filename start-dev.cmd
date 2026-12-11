@echo off
REM Next.js :3000 "listen EACCES" -> Windows TCP excluded ranges (Hyper-V / WinNAT).
REM Check: netsh interface ipv4 show excludedportrange protocol=tcp
REM Fix (Admin CMD): net stop winnat
REM              then: net start winnat
REM              Re-check netsh; reboot if 3000 still excluded.
setlocal EnableDelayedExpansion
cd /d "%~dp0"
if not exist "package.json" (
  echo.
  echo [XATO] package.json topilmadi. Papka: !CD!
  echo Loyiha ildizi D:\SALESDOC bo'lishi kerak ^(ichida backend, frontend, package.json^).
  echo.
  pause
  exit /b 1
)
echo To'liq stack: Docker, migrate, seed, Next tozalash, keyin API + worker + web...
echo Tez takrorlash ^(DB allaqachon tayyor bo'lsa^): start-dev-quick.cmd yoki npm run dev:quick
echo.
echo Docker servislarini ishga tushirish ^(Postgres, Redis^)...
docker compose --env-file "infrastructure\.env.local" -f "infrastructure\docker-compose.yml" up -d postgres redis
if errorlevel 1 (
  echo.
  echo [XATO] Docker servislarini ishga tushirib bo'lmadi.
  echo Docker Desktop ishlayotganini tekshiring va qayta urinib ko'ring.
  echo.
  pause
  exit /b 1
)
REM backend/.env aksit uchun odatda localhost:15433 — bu compose emas, savdo_postgres18.
set NEED_PG18=0
findstr /R /C:":15433/" "backend\.env" "backend\.env.local" >nul 2>&1
if not errorlevel 1 set NEED_PG18=1
if "%NEED_PG18%"=="1" (
  echo Aksit DB: savdo_postgres18 ^(15433^) yoqilmoqda...
  docker start savdo_postgres18 >nul 2>&1
  if errorlevel 1 (
    echo [XATO] savdo_postgres18 topilmadi yoki ishga tushmadi. backend/.env 15433 ga qaraydi.
    pause
    exit /b 1
  )
)
echo Servislar health holatini kutish...
set /a _tries=0
:wait_health
set /a _tries+=1
for /f %%h in ('docker inspect --format "{{.State.Health.Status}}" savdo_postgres 2^>nul') do set PGH=%%h
for /f %%h in ('docker inspect --format "{{.State.Health.Status}}" savdo_redis 2^>nul') do set RDSH=%%h
set PG18OK=1
if "%NEED_PG18%"=="1" (
  set PG18OK=0
  for /f %%s in ('docker inspect --format "{{.State.Status}}" savdo_postgres18 2^>nul') do if "%%s"=="running" set PG18OK=1
  docker exec savdo_postgres18 pg_isready -U postgres -d savdo_db >nul 2>&1
  if errorlevel 1 set PG18OK=0
)
if "%PGH%"=="healthy" if "%RDSH%"=="healthy" if "%PG18OK%"=="1" goto health_ok
if %_tries% GEQ 30 (
  echo [XATO] Postgres/Redis health timeout. PG=%PGH% REDIS=%RDSH% PG18OK=%PG18OK%
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul
goto wait_health
:health_ok
echo DB migratsiyalarini tekshirish ^(db:deploy^)...
call npm run db:deploy
if errorlevel 1 (
  echo [XATO] db:deploy bajarilmadi.
  pause
  exit /b 1
)
echo Seed ma'lumotlarini tekshirish ^(db:seed, ~30 soniya^)...
call npm run db:seed
if errorlevel 1 (
  echo [XATO] db:seed bajarilmadi.
  pause
  exit /b 1
)
call npm run dev:clean
endlocal
