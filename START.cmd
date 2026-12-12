@echo off
cd /d "%~dp0backend"
if exist ".venv\Scripts\python.exe" goto ready
if exist "C:\Python312\python.exe" (
  C:\Python312\python.exe -m venv .venv
) else (
  py -3 -m venv .venv
)
:ready
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 goto end
echo http://127.0.0.1:8051
.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8051
:end
pause
