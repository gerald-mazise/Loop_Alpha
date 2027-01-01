@echo off
REM =========================================================
REM  Loop Alpha - double-click launcher for this platform
REM
REM  What it does, in order:
REM    1. checks that Node.js is installed
REM    2. installs project dependencies on the first run
REM    3. opens the app in your browser if it is already running
REM    4. clears a stale dev server left behind on port 3456
REM    5. starts the app in its own "Loop Alpha dev server" window
REM    6. waits for the app to answer, then opens your browser
REM
REM  Keep this file inside the loop-alpha-v2 folder, next to
REM  package.json. Close the dev-server window to stop the app.
REM =========================================================
setlocal EnableExtensions
title Launch Loop Alpha
cd /d "%~dp0"

set "PORT=3456"
set "URL=http://localhost:3456"

echo.
echo  ==============================================
echo   Loop Alpha - sustainability intelligence
echo  ==============================================
echo.

REM ---- 1. Node.js present? ----------------------------------
where node >nul 2>nul
if errorlevel 1 (
    echo [Loop Alpha] Node.js was not found on this computer.
    echo              Install Node.js 18 or newer from https://nodejs.org
    echo              and run this launcher again.
    pause
    exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
    echo [Loop Alpha] npm was not found on this computer.
    echo              Re-install Node.js from https://nodejs.org and try again.
    pause
    exit /b 1
)

REM ---- 2. First run: install dependencies --------------------
if exist "node_modules\" goto deps_ok
echo [Loop Alpha] First run: installing dependencies with npm install...
echo              This takes a few minutes, on the first launch only.
call npm install
if errorlevel 1 (
    echo [Loop Alpha] npm install failed - see the messages above,
    echo              then try running the launcher again.
    pause
    exit /b 1
)
:deps_ok

REM ---- 3. Already serving? Just open the browser. -------------
powershell -NoProfile -Command "try { Invoke-WebRequest -Uri 'http://127.0.0.1:%PORT%/' -UseBasicParsing -TimeoutSec 2 | Out-Null; exit 0 } catch { if ($_.Exception.Response) { exit 0 } else { exit 1 } }" >nul 2>nul
if not errorlevel 1 (
    echo [Loop Alpha] The app is already running at %URL%.
    echo              Opening your browser now.
    start "" "%URL%"
    exit /b 0
)

REM ---- 4. Port held but not answering: stale-server cleanup ---
set "FOREIGN_PID="
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /C:":%PORT% " ^| findstr /C:"LISTENING"') do call :sweep %%P
if not defined FOREIGN_PID goto boot
echo.
echo [Loop Alpha] Port %PORT% is held by another program (PID %FOREIGN_PID%)
echo              that does not belong to Loop Alpha.
choice /C YN /M "Close that program and start Loop Alpha anyway"
if errorlevel 2 goto keep
taskkill /PID %FOREIGN_PID% /T /F >nul 2>nul
echo [Loop Alpha] Asked Windows to close it.
ping -n 2 127.0.0.1 >nul
:keep

REM ---- 5. Start the dev server in its own window --------------
:boot
echo [Loop Alpha] Starting the app in a separate "Loop Alpha dev server" window...
start "Loop Alpha dev server" cmd /k npm run dev

REM ---- 6. Wait for the app to answer, then open the browser ---
echo [Loop Alpha] Waiting for the app to answer (first start can take a minute)...
set /a TRY=0
:wait
ping -n 2 127.0.0.1 >nul
powershell -NoProfile -Command "try { Invoke-WebRequest -Uri 'http://127.0.0.1:%PORT%/' -UseBasicParsing -TimeoutSec 2 | Out-Null; exit 0 } catch { if ($_.Exception.Response) { exit 0 } else { exit 1 } }" >nul 2>nul
if not errorlevel 1 goto ready
set /a TRY+=1
if %TRY% LSS 45 goto wait
echo [Loop Alpha] The app did not answer within about a minute.
echo              Keep the "Loop Alpha dev server" window open and
echo              check it for error messages, then try again.
:ready
echo [Loop Alpha] Opening %URL% in your browser.
echo              Keep the server window open while using the app;
echo              closing that window stops Loop Alpha.
start "" "%URL%"
exit /b 0

REM ---- sweep: called for every PID found listening on the port ----
REM Kills the PID only when it belongs to this app (node / npm / cmd);
REM otherwise remembers it as a foreign program for the Y/N prompt.
:sweep
tasklist /FI "PID eq %1" /NH 2>nul | findstr /I "node.exe npm.cmd cmd.exe npm" >nul
if errorlevel 1 goto sweep_foreign
echo [Loop Alpha] Closing stale server process (PID %1)...
taskkill /PID %1 /T /F >nul 2>nul
ping -n 2 127.0.0.1 >nul
goto sweep_done
:sweep_foreign
set "FOREIGN_PID=%1"
:sweep_done
exit /b 0
