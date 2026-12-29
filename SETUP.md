# BLIS Phase 9 • Windows PowerShell

Use Node.js 24 and Git. This guide uses an existing PostgreSQL service on port 5432. Phase 9 was tested with Python 3.12 and PostgreSQL 16 on Linux. Phase 2 was also checked with Python 3.13 and PostgreSQL 19 on Windows. The two services run locally. Use fictional information only.

For an existing installation, see [the Phase 9 upgrade steps](docs/PHASE9.md). Install frontend dependencies again for the OCR files. Rebuild the optional search model index if you used it previously.

## 1. Prepare a local database

If both databases already exist, keep them and skip to step 2. Back up any data you need before upgrading. The API adds the portal tables, case tracking fields and versioned search index on startup. Existing advocate profiles stay private. No extension is required. For a new installation, in pgAdmin, create a login role called blis with a private password and no server administration privileges. Create two databases owned by blis, named blis and blis_test. Leave the test database empty. The API creates its tables on first startup.

## 2. Start the API

The commands below use local demo codes. For actual mailbox delivery, replace the console setting with [SMTP configuration](docs/PHASE8.md#smtp-delivery).

From the repository root, run the following in PowerShell. Enter the password for the blis role at the masked prompt. Skip virtual environment creation if .venv exists. The database URL lives in this terminal session only.

```powershell
cd blis-backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# For PostgreSQL 19 on Windows, use the installed client library.
# On systems using the bundled driver, omit this conditional block.
if (Test-Path 'C:\Program Files\PostgreSQL\19\bin\libpq.dll') {
    $env:Path = "C:\Program Files\PostgreSQL\19\bin;$env:Path"
    $env:PSYCOPG_IMPL = "python"
}
$secret = Read-Host "Password for the blis database role" -AsSecureString
$pw = [Uri]::EscapeDataString([System.Net.NetworkCredential]::new("", $secret).Password)
$env:DATABASE_URL = "postgresql://blis:${pw}@127.0.0.1:5432/blis"
# Local demo only. Codes print in this terminal for @example.test accounts.
$env:BLIS_MAIL_MODE = "console"
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --timeout-keep-alive 30
```

Keep Smart App Control enabled. Never print or commit DATABASE_URL. For a new terminal session, repeat the driver and password steps.

Check http://127.0.0.1:8000/api/health for a true result. Keep this window open.

## 3. Start the website

In a second PowerShell terminal at the repository root, run

```powershell
cd blis-frontend
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3000 and create a citizen account with a fresh address such as citizen@example.test. Use the eight-digit code printed by the backend in local demo mode. Use at least 12 characters for the password. Sign in, add a fictional case under My cases, refresh and sign out. Sign back in and confirm the case remains. Sign in as another citizen and confirm a separate workspace.

Open the citizen assistant, search for `BNS 303` and check the citation to PDF page 88. Refresh to check that the result remains. See [Phase 3](docs/PHASE3.md) for more checks.

A failed connection usually means the API or PostgreSQL has stopped. Use port 3000 for Next.js and port 8000 for FastAPI. An existing .env.local can override BACKEND_API_URL at build time. APP_ORIGINS on the API defaults to http://localhost:3000 and http://127.0.0.1:3000. Use an exact comma-separated list without trailing slashes when changing origins.

## 4. Optional staff accounts

For normal onboarding, [apply as an advocate in the browser](docs/PHASE8.md). Use the admin command below for the first administrator. The optional advocate command directly provisions a trusted test account and skips the application queue.

Stop the API with Ctrl+C in the first terminal. With the same DATABASE_URL, create staff accounts only for authorized testers. Each command prompts for a new password twice. Existing emails cannot be promoted by this command.

```powershell
.\.venv\Scripts\python.exe provision.py advocate advocate@example.test "Test Advocate"
.\.venv\Scripts\python.exe provision.py admin admin@example.test "Test Administrator"
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --timeout-keep-alive 30
```

## 5. Run the automated tests

Stop both servers with Ctrl+C. In the first terminal, still inside blis-backend, run

```powershell
$env:Path = "$PWD\.venv\Scripts;$env:Path"
$env:DATABASE_URL = "postgresql://blis:${pw}@127.0.0.1:5432/blis_test"
python -m unittest -v test_api test_research test_portals test_onboarding
cd ..\blis-frontend
npm.cmd ci
npm.cmd run typecheck
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd test
```

Playwright starts its own API and production web server. Test accounts use generated credentials. Tests keep their records in the disposable test database. To return to development, use the blis database in step 2. The CI workflow uses a fresh database for each run.

## Boundaries

- Public signup creates citizens. Server-side sessions last eight hours. Sign out revokes the current token. Each user owns their cases, draft text, questions and preferences. Advocates choose whether to submit a directory listing.
- Cases support private notes, status, manual hearing dates and deletion. Drafts reopen as read-only text. Citizen chat saves results with their citations. Earlier questions can be submitted again. Advocate searches are temporary. Starting a new chat asks before deleting saved questions.
- [Search enhancements](docs/PHASE4.md), [source follow-ups](docs/PHASE5.md) and [browser-based file tools](docs/PHASE6.md) are available. See the [three-portal walkthrough](docs/PHASE7.md) for reviews, appointments, private client notes, account suspension and catalogue controls. Non-English language selections save a preference only.
- This is a local academic build. Before public use, add TLS with COOKIE_SECURE=1, test real mailbox delivery and recovery, appropriate registration and request limits, database migration and backup procedures, privacy review and independent security testing. Keep credentials, case data and environment files out of Git.
