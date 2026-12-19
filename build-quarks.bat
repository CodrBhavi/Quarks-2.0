@echo off
setlocal EnableExtensions DisableDelayedExpansion

rem QUARKS Windows build: C++20 engine -> WebAssembly, tests, React production bundle.
rem Run from this folder (or double-click). Optional overrides:
rem   QUARKS_EMSDK_ENV  full path to emsdk_env.bat (default: ..\emsdk\emsdk_env.bat)
rem   QUARKS_NINJA      full path to ninja.exe (default: .tools\pythonpkgs\bin\ninja.exe, then PATH)
rem   QUARKS_NO_PAUSE   set to 1 for unattended use so failures do not wait for a key press.

cd /d "%~dp0"
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "BUILD_DIR=%ROOT%\build\wasm"
set "ENGINE_MJS=%BUILD_DIR%\quantumlab_wasm.mjs"
set "ENGINE_WASM=%BUILD_DIR%\quantumlab_wasm.wasm"

echo.
echo ============================================================
echo  QUARKS - full Windows build and verification
echo ============================================================

where node.exe >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js was not found on PATH. Install Node.js 22 or newer.
  goto :failed
)
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo ERROR: npm.cmd was not found on PATH. Install Node.js with npm.
  goto :failed
)
where cmake.exe >nul 2>&1
if errorlevel 1 (
  echo ERROR: CMake 3.20 or newer was not found on PATH.
  goto :failed
)

set "EMSDK_ENV=%QUARKS_EMSDK_ENV%"
if not defined EMSDK_ENV set "EMSDK_ENV=%ROOT%\..\emsdk\emsdk_env.bat"
if not exist "%EMSDK_ENV%" (
  echo ERROR: Emscripten activation script not found at "%EMSDK_ENV%".
  echo Install the official EMSDK beside this repository or set QUARKS_EMSDK_ENV.
  goto :failed
)

set "NINJA=%QUARKS_NINJA%"
if not defined NINJA set "NINJA=%ROOT%\.tools\pythonpkgs\bin\ninja.exe"
if not exist "%NINJA%" (
  set "NINJA="
  for /f "delims=" %%I in ('where ninja.exe 2^>nul') do if not defined NINJA set "NINJA=%%I"
)
if not defined NINJA (
  echo ERROR: Ninja was not found in .tools\pythonpkgs\bin or on PATH.
  echo Install Ninja 1.13.0 locally with: python -m pip install --target .tools\pythonpkgs ninja==1.13.0
  goto :failed
)

if not exist "%ROOT%\build" mkdir "%ROOT%\build"
if not exist "%ROOT%\build\emscripten-temp" mkdir "%ROOT%\build\emscripten-temp"
set "TEMP=%ROOT%\build\emscripten-temp"
set "TMP=%TEMP%"

echo [1/6] Activating Emscripten SDK...
call "%EMSDK_ENV%" >"%ROOT%\build\emsdk-env.log" 2>&1
if errorlevel 1 (
  echo ERROR: Emscripten activation failed. Output saved to "%ROOT%\build\emsdk-env.log".
  type "%ROOT%\build\emsdk-env.log"
  goto :failed
)
where emcc.exe >nul 2>&1
if errorlevel 1 (
  echo ERROR: emcc was not available after activating "%EMSDK_ENV%".
  goto :failed
)
echo       emcc, emcmake and Ninja are ready.

echo [2/6] Configuring C++20 -^> WebAssembly with CMake + Ninja...
emcmake cmake -S "%ROOT%" -B "%BUILD_DIR%" -G Ninja -DCMAKE_MAKE_PROGRAM="%NINJA%" -DCMAKE_BUILD_TYPE=Release -DQUANTUMLAB_BUILD_WASM=ON -DQUANTUMLAB_BUILD_TESTS=ON
if errorlevel 1 goto :failed

echo [3/6] Building the engine...
cmake --build "%BUILD_DIR%" --parallel
if errorlevel 1 goto :failed
if not exist "%ENGINE_MJS%" (
  echo ERROR: Expected Emscripten loader "%ENGINE_MJS%" was not generated.
  goto :failed
)
if not exist "%ENGINE_WASM%" (
  echo ERROR: Expected WebAssembly binary "%ENGINE_WASM%" was not generated.
  goto :failed
)
echo.
echo Running WebAssembly CTest suite...
ctest --test-dir "%BUILD_DIR%" --output-on-failure
if errorlevel 1 goto :failed

echo.
echo [4/6] Installing locked frontend dependencies with npm.cmd ci...
cd /d "%ROOT%\frontend"
call npm.cmd ci --no-audit --no-fund
if errorlevel 1 goto :failed

echo.
echo [5/6] Running frontend tests and TypeScript check...
call npm.cmd test
if errorlevel 1 goto :failed
call npm.cmd run typecheck
if errorlevel 1 goto :failed

echo.
echo [6/6] Building the production React bundle...
call npm.cmd run build
if errorlevel 1 goto :failed

cd /d "%ROOT%"
echo.
echo ============================================================
echo  QUARKS build and verification completed successfully.
echo  Engine loader : %ENGINE_MJS%
echo  Engine binary : %ENGINE_WASM%
echo  Frontend dist : %ROOT%\frontend\dist
echo  Start the app : "%ROOT%\run-quarks.bat"
echo ============================================================
exit /b 0

:failed
echo.
echo ============================================================
echo  QUARKS build failed. Review the error output above.
echo ============================================================
if not defined QUARKS_NO_PAUSE pause
exit /b 1
