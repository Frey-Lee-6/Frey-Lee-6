@echo off
setlocal
cd /d "%~dp0"

where powershell >nul 2>nul
if errorlevel 1 (
  echo Windows PowerShell was not found.
  pause
  exit /b 1
)

echo Starting FX Desktop Widget...
powershell -NoProfile -File "%~dp0FxWidget.ps1"
