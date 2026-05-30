@echo off
setlocal
cd /d "%~dp0"

set "NODE_EXE=C:\Users\21105\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

echo ========================================
echo Civil Innovation Agent Server
echo ========================================
echo Working directory:
echo %cd%
echo.
echo Node executable:
echo %NODE_EXE%
echo.
echo If the server starts successfully, keep this window open.
echo Then visit:
echo http://127.0.0.1:4173
echo.

start "" "http://127.0.0.1:4173"
"%NODE_EXE%" server.js

echo.
echo Server stopped. If there is an error above, send a screenshot to Codex.
pause
