@echo off
chcp 65001 > nul
cd /d %~dp0
set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY (where python >nul 2>nul && set PY=python)
if not defined PY (
  echo Python is not installed. Install Python 3.11+ from https://www.python.org and check "Add python.exe to PATH".
  pause
  exit /b 1
)
%PY% -m venv .venv
.venv\Scripts\python -m pip install --upgrade pip
.venv\Scripts\python -m pip install -r requirements.txt
if errorlevel 1 (
  echo Install failed. Check your internet connection and run install.bat again.
  pause
  exit /b 1
)
if not exist .env copy .env.example .env > nul
echo.
echo Done. Double-click run.bat to start.
pause
