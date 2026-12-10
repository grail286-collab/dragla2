@echo off
chcp 65001 >nul
rem Удаление режима «Время тьмы» (t154): запускает remove_darkness.ps1 из этой же папки
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0remove_darkness.ps1"
pause
