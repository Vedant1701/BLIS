# BLIS local PostgreSQL

This optional launcher adds a separate development database to the existing [BLIS repository](https://github.com/Vedant1701/BLIS). It uses the repository's schema.sql and main.py. No AI or legal services are added.

## First start on Windows

1. Install Python 3.12 and [PostgreSQL 16 for Windows](https://www.postgresql.org/download/windows/) with the server and command-line tools. Keep the standard PostgreSQL service on its default port if you already use it.
2. Open blis-backend in your local repository. If you already use PostgreSQL 19 on port 5432, follow [the existing service guide](../SETUP.md) instead.
3. For a fictional local demo, open PowerShell in the backend folder as your regular Windows user. Set `$env:BLIS_MAIL_MODE = "console"` and then run `.\BLIS-Database.cmd`. For real inbox tests use [SMTP settings](../docs/PHASE8.md#smtp-delivery) instead. It prepares a Python virtual environment, installs missing dependencies, initializes PostgreSQL and starts the FastAPI service. The first run requires internet access for Python packages.
4. Leave the terminal open. Visit http://127.0.0.1:8000/api/health and look for {"ok":true}. The site needs the separate frontend. Open another terminal at the repository root and run the commands below with Node.js 24 installed.

```powershell
cd blis-frontend
npm ci
npm run dev
```

Go to http://localhost:3000 and create a test citizen account using citizen@example.test and the latest code in the backend window. Add a fictional case, refresh, and check the saved item. Use fictional information only.

## What the launcher creates

| Item | Value |
|---|---|
| PostgreSQL address | 127.0.0.1 on port 55432 |
| Application database and login | blis |
| Test database and login | blis_test |
| Tables in each | users, sessions, activity, messages, login_attempts, legal_sections, consultations, catalogue, audit_events, email_challenges, reading_list |
| Storage | %LOCALAPPDATA%\BLIS\postgres-local |
| Troubleshooting log | %LOCALAPPDATA%\BLIS\postgres-local\postgres.log |

The launcher generates local passwords once. It does not ask for the password of an existing PostgreSQL installation. The two restricted logins have separate databases. The .key files are plain local credentials. Keep the folder private, off Git and out of screenshots. Do not delete the storage directory or the keys. The launcher leaves existing databases on 5432 untouched and does not import their accounts. Use the original SETUP.md workflow if you already have data in a separate existing database.

To inspect the app database in pgAdmin, register a server named BLIS Local, set the address and port from the table and enter blis for the maintenance database and username. Read the password privately from the local blis.key file. Never use the owner key for the application.

## PowerShell commands

From blis-backend run only the command you need.

| Command | Effect |
|---|---|
| .\BLIS-Database.cmd start | Start PostgreSQL and prepare the tables without starting the API |
| .\BLIS-Database.cmd | Start the database and API together |
| .\BLIS-Database.cmd status | Check both databases and the eleven required tables |
| .\BLIS-Database.cmd test | Run the API suite against blis_test |
| .\BLIS-Database.cmd stop | Stop the private PostgreSQL instance after closing the API |

Press Ctrl+C in the API terminal before stopping the database. Reopen the launcher after a reboot. It reuses the same storage. If PostgreSQL is installed in a custom folder, set $env:BLIS_PG_BIN to the folder containing pg_ctl.exe and initdb.exe, then launch from the same terminal. If port 55432 is busy, check which service owns it before trying again.

To run a fresh restart check, stop the API and database, then run `.\.venv\Scripts\python.exe -m unittest -v test_local_db` from blis-backend. This test uses a temporary cluster and checks a saved case, draft, question, citation, session and fresh login after restart. It needs free ports 8000 and 55432.
