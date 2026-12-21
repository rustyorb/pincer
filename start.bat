@echo off
setlocal
cd /d "%~dp0"

set "NO_PAUSE=0"
for %%A in (%*) do (
  if /i "%%~A"=="--no-pause" set "NO_PAUSE=1"
)

where node >nul 2>nul
if errorlevel 1 (
  echo Error: Node.js is not installed or not on PATH.
  echo Install Node.js 20+ from https://nodejs.org/ and try again.
  set "EXIT_CODE=1"
  goto :done
)

node "%~dp0scripts\server-ctl.mjs" start %*
set "EXIT_CODE=%errorlevel%"

:done
if "%NO_PAUSE%"=="0" (
  echo %cmdcmdline% | find /i "/c" >nul
  if not errorlevel 1 pause
)
exit /b %EXIT_CODE%
