@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js LTS antes de continuar.
  pause
  exit /b 1
)
call npm install
if errorlevel 1 (
  echo Falha na instalacao.
  pause
  exit /b 1
)
echo Dependencias instaladas. Execute iniciar.bat para abrir o Maturador OS.
pause
