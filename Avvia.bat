@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Manca Node.js: installalo da https://nodejs.org e riapri questo file.
  pause
  exit /b 1
)
node server.js --apri
pause
