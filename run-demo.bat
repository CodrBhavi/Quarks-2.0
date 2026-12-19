@echo off
rem Compatibility entry point. QUARKS is now launched by run-quarks.bat,
rem which reuses the built WebAssembly engine and bootstraps it only when needed.
call "%~dp0run-quarks.bat" %*
exit /b %ERRORLEVEL%
