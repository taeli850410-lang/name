@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo ============================================
echo  blog-autoposter install
echo ============================================
echo.

rem 1) Stop early when started from inside the ZIP without extracting it.
if not exist "%~dp0requirements.txt" (
  echo [ERROR] requirements.txt not found next to install.bat.
  echo  - The ZIP file is probably not extracted yet.
  echo  - Right-click the ZIP file, choose "Extract All", then run install.bat
  echo    inside the extracted blog-autoposter folder.
  pause
  exit /b 1
)

rem 2) Find Python. Prefer 3.13, 3.12, 3.11 through the py launcher, then any Python 3.
set "PY="
for %%v in (3.13 3.12 3.11) do (
  if not defined PY (
    py -%%v -c "import sys" >nul 2>nul && set "PY=py -%%v"
  )
)
if not defined PY (
  py -3 -c "import sys" >nul 2>nul && set "PY=py -3"
)
if not defined PY (
  python -c "import sys" >nul 2>nul && set "PY=python"
)
if not defined PY (
  echo [ERROR] Python not found.
  echo  - Install Python from https://www.python.org/downloads
  echo  - If the installer shows "Add python.exe to PATH", check it.
  echo  - Close this window and run install.bat again after installing.
  pause
  exit /b 1
)
%PY% -c "import sys, platform; print('Using Python', sys.version.split()[0], platform.architecture()[0], sys.executable)"
%PY% -c "import sys; sys.exit(0 if sys.version_info[:2] >= (3, 11) else 1)"
if errorlevel 1 (
  echo [ERROR] Python 3.11 or newer is needed. Install the latest Python and run again.
  pause
  exit /b 1
)

rem 3) Create the environment in a short local folder that OneDrive does not sync.
rem    Long or synced paths such as Desktop under OneDrive often break pip on Windows.
set "VENV=%LOCALAPPDATA%\blog-autoposter\venv"
echo Creating environment: %VENV%
%PY% -m venv --clear "%VENV%"
if errorlevel 1 (
  echo [ERROR] Could not create the Python environment in %VENV%
  echo  - Close any open run.bat window and try again.
  pause
  exit /b 1
)

rem 4) Install packages. Output stays on screen; details also go to install_log.txt.
set "LOG=%~dp0install_log.txt"
if exist "%LOG%" del "%LOG%"
set "PYTHONUTF8=1"
echo.
echo Installing packages... this takes 3-10 minutes. Please wait.
"%VENV%\Scripts\python.exe" -m pip install --quiet --upgrade pip >nul 2>nul
"%VENV%\Scripts\python.exe" -m pip install --prefer-binary --disable-pip-version-check --log "%LOG%" -r "%~dp0requirements.txt"
if errorlevel 1 (
  echo.
  echo [ERROR] Package install failed.
  echo  - Take a screenshot of this window and send it,
  echo    or send install_log.txt from this folder.
  pause
  exit /b 1
)

if not exist "%~dp0.env" copy "%~dp0.env.example" "%~dp0.env" > nul
echo.
echo ============================================
echo  Done. Double-click run.bat to start.
echo ============================================
pause
