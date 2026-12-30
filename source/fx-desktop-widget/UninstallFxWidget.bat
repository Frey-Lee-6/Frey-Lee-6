@echo off
setlocal

powershell -NoProfile -Command "$ErrorActionPreference = 'Stop'; $desktop = [Environment]::GetFolderPath('Desktop'); $shortcutPath = Join-Path $desktop 'FX Desktop Widget.lnk'; if (Test-Path $shortcutPath) { Remove-Item $shortcutPath -Force }; $appDir = Join-Path $env:LOCALAPPDATA 'FxDesktopWidget'; if (Test-Path -LiteralPath $appDir) { foreach ($file in @('FxWidget.ps1','RunFxWidget.vbs')) { $path = Join-Path $appDir $file; if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force } }; if (-not (Get-ChildItem -LiteralPath $appDir -Force)) { Remove-Item -LiteralPath $appDir } }"
if errorlevel 1 exit /b 1

echo.
echo Uninstalled.
pause
