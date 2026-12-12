@echo off
cd /d "%~dp0"
python -c "import fastapi,uvicorn,sklearn,numpy,pydantic;assert pydantic.VERSION.startswith('2.')" >nul 2>&1
if errorlevel 1 python -m pip install -r backend/requirements.txt
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0start.ps1"
pause
