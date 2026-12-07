@echo off
chcp 65001 > nul
cd /d %~dp0
if not exist .venv\Scripts\python.exe (
  echo Run install.bat first.
  pause
  exit /b 1
)
.venv\Scripts\python -m streamlit run app\main.py --server.address 127.0.0.1 --browser.gatherUsageStats false
