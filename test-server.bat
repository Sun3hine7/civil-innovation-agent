@echo off
setlocal
cd /d "%~dp0"

set "NODE_EXE=C:\Users\21105\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

echo Checking JavaScript syntax...
"%NODE_EXE%" --check server.js
if errorlevel 1 (
  echo.
  echo server.js has a syntax error.
  pause
  exit /b 1
)

echo.
echo Syntax OK.
pause
