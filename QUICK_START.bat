@echo off
title Honeybee Launcher
echo ========================================
echo   HONEYBEE PROJECT - QUICK START
echo ========================================
echo.

set ROOT=%~dp0

:: ---- BACKEND ----
echo [1/2] Starting Backend...
start "Honeybee Backend" cmd /k "cd /d %ROOT%backend && call venv\Scripts\activate.bat && python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000"

echo      Waiting for backend...
timeout /t 5 /nobreak > nul

:: ---- FRONTEND ----
echo [2/2] Starting Frontend...
start "Honeybee Frontend" cmd /k "cd /d %ROOT%frontend-react && npm run dev"

echo.
echo ========================================
echo   Backend  : http://localhost:8000
echo   Docs     : http://localhost:8000/docs
echo   Frontend : http://localhost:3000
echo ========================================
pause
