@echo off
setlocal EnableExtensions DisableDelayedExpansion

rem QUARKS one-click Windows launcher.
rem - Reuses the compiled engine while it is newer than the C++/CMake sources.
rem - Bootstraps missing engine/frontend outputs through build-quarks.bat.
rem - Starts Vite at http://127.0.0.1:5173/ and opens the default browser.
rem Set QUARKS_NO_BROWSER=1 to keep the browser closed (for example in CI).
rem Set QUARKS_NO_PAUSE=1 to prevent build errors from waiting for a key press.

cd /d "%~dp0"
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "APP_URL=http://127.0.0.1:5173/"

where node.exe >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js was not found on PATH. Install Node.js 22 or newer.
  if not defined QUARKS_NO_PAUSE pause
  exit /b 1
)
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo ERROR: npm.cmd was not found on PATH. Install Node.js with npm.
  if not defined QUARKS_NO_PAUSE pause
  exit /b 1
)

rem If a QUARKS dev server is already answering, reuse it instead of hitting Vite's strict port.
where curl.exe >nul 2>&1
if errorlevel 1 goto :not_running
curl.exe -sS --max-time 2 "%APP_URL%" 2>nul | findstr /I /C:"QUARKS" >nul
if errorlevel 1 goto :not_running
echo [QUARKS] Already running at %APP_URL%
if not defined QUARKS_NO_BROWSER start "" "%APP_URL%"
exit /b 0

:not_running
if not exist "%ROOT%\build\wasm\quantumlab_wasm.mjs" goto :bootstrap
if not exist "%ROOT%\build\wasm\quantumlab_wasm.wasm" goto :bootstrap
if not exist "%ROOT%\frontend\node_modules\vite\bin\vite.js" goto :bootstrap

rem Only compare engine inputs; editing frontend files is handled live by Vite.
powershell.exe -NoProfile -NonInteractive -Command "$src = @(Get-ChildItem -LiteralPath 'src','include' -Recurse -File) + @(Get-Item -LiteralPath 'CMakeLists.txt'); $art = @(Get-Item -LiteralPath 'build\wasm\quantumlab_wasm.mjs','build\wasm\quantumlab_wasm.wasm'); $newest = ($src | Measure-Object -Property LastWriteTimeUtc -Maximum).Maximum; $oldest = ($art | Measure-Object -Property LastWriteTimeUtc -Minimum).Minimum; if ($newest -gt $oldest) { exit 1 } else { exit 0 }"
if errorlevel 1 goto :engine_changed

echo [QUARKS] WebAssembly engine is up to date; skipping rebuild.
goto :start_frontend

:engine_changed
echo [QUARKS] Engine sources changed; rebuilding and verifying with build-quarks.bat...
call "%ROOT%\build-quarks.bat"
if errorlevel 1 exit /b 1
goto :start_frontend

:bootstrap
echo [QUARKS] Build outputs or frontend packages are missing; running build-quarks.bat...
call "%ROOT%\build-quarks.bat"
if errorlevel 1 exit /b 1

:start_frontend
cd /d "%ROOT%\frontend"
echo.
echo [QUARKS] Starting the React development server...
echo [QUARKS] Open %APP_URL% and keep this window open. Press Ctrl+C to stop.
echo.
if defined QUARKS_NO_BROWSER goto :start_without_browser
call npm.cmd run dev -- --open
exit /b %ERRORLEVEL%

:start_without_browser
call npm.cmd run dev
exit /b %ERRORLEVEL%
