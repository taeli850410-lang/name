@echo off
chcp 65001 > nul
cd /d %~dp0
where py >nul 2>nul
if errorlevel 1 (
  echo Python is not installed. Install Python 3.11+ from https://www.python.org and check "Add python.exe to PATH".
  pause
  exit /b 1
)
py -3 -m venv .venv
.venv\Scripts\python -m pip install --upgrade pip
.venv\Scripts\python -m pip install -r requirements.txt
if not exist .env copy .env.example .env
echo.
echo Done. Put your API keys in the .env file, then run run.bat
pause
