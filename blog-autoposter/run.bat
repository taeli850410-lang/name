@echo off
chcp 65001 > nul
cd /d %~dp0
if not exist .venv\Scripts\python.exe (
  echo Run install.bat first.
  pause
  exit /b 1
)
echo Starting... the program opens in your browser in a few seconds. Keep this window open while you use it.
start "" cmd /c "timeout /t 5 /nobreak >nul & start http://127.0.0.1:8501"
.venv\Scripts\python -m streamlit run app\main.py
