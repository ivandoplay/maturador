@echo off
setlocal
cd /d "%~dp0"
echo.
echo  ==========================================
echo       MATURADOR OS - INICIADOR LOCAL
echo  ==========================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale a versao LTS em https://nodejs.org/
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo [ERRO] npm nao encontrado. Reinstale o Node.js LTS.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\tsx.cmd" goto install
if not exist "node_modules\.bin\concurrently.cmd" goto install
goto start
:install
echo [1/2] Instalando dependencias...
call npm install
if errorlevel 1 (
  echo [ERRO] Falha ao instalar dependencias.
  pause
  exit /b 1
)
:start
echo [2/2] Iniciando motor WhatsApp e painel...
call npm run dev
pause
