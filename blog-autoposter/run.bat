@echo off
chcp 65001 > nul
cd /d "%~dp0"
set "VENV=%LOCALAPPDATA%\blog-autoposter\venv"
if not exist "%VENV%\Scripts\python.exe" (
  echo Run install.bat first.
  pause
  exit /b 1
)
echo Starting... the program opens in your browser in a few seconds.
echo Keep this window open while you use the program.
start "" cmd /c "timeout /t 5 /nobreak >nul & start http://127.0.0.1:8501"
"%VENV%\Scripts\python.exe" -m streamlit run app\main.py
if errorlevel 1 pause
