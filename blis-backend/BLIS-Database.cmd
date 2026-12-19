@echo off
setlocal
cd /d "%~dp0"
if not exist "schema.sql" goto wrongfolder
if not exist "main.py" goto wrongfolder
if not exist "requirements.txt" goto wrongfolder
set "PYEXE=.venv\Scripts\python.exe"
if exist "%PYEXE%" goto deps
py -3.12 -m venv .venv
if not errorlevel 1 goto deps
python -m venv .venv
if errorlevel 1 goto pythonerror
:deps
"%PYEXE%" -c "import argon2, fastapi, httpx, psycopg, uvicorn, pydantic" >nul 2>&1
if not errorlevel 1 goto launch
"%PYEXE%" -m pip install -r requirements.txt
if errorlevel 1 goto failed
:launch
"%PYEXE%" local_db.py %*
if errorlevel 1 goto failed
exit /b 0
:wrongfolder
echo Copy these files into the existing BLIS project under blis-backend, alongside main.py.
goto failed
:pythonerror
echo Install Python 3.12 with the Windows launcher and reopen this file.
:failed
echo Setup stopped. Review the message above. The local files were kept.
pause
exit /b 1
