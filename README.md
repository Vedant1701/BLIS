# BLIS • Bharat Legal Intelligence System

**Phase 10 | Local academic build**

Next.js 16 · React 19 · TypeScript · FastAPI · PostgreSQL

BLIS helps students explore Indian statutes, inspect supporting text, prepare fictional matters and follow an inquiry across three role-based portals. Use fictional data only. This is an educational project. Verify legal information with current official sources and qualified professionals.

[Quick start](#quick-start) · [Phase 10 upgrade](docs/PHASE10.md) · [Accounts and email](docs/PHASE8.md) · [Database and staff setup](SETUP.md) · [Three-portal walkthrough](docs/PHASE7.md) · [Test results](docs/VALIDATION.md) · [GitHub checks](https://github.com/Vedant1701/BLIS/actions)

## What each portal does

| Portal | Working features |
|---|---|
| Citizen | Register, search statutes, save citations, track cases, prepare drafts, search selected judgments and request consultations |
| Advocate | Save selected citations without storing search history, manage private cases, submit a directory profile, reply to inquiries, manage appointments and keep private client notes |
| Administrator | Review directory listings, disable and restore accounts, inspect current counts, control template visibility, flag source reviews and inspect recent audit events |

Search **1,747 provision references** across the Constitution and seven Acts. Open the official PDF at the relevant page, compare provisions or follow links to four selected Supreme Court decisions. Citizens and advocates can save references to their own reading lists and download a brief. Hindi and Marathi guides cover 49 topics. Exact lookup works without a model or API key. [Document tools](docs/PHASE9.md#read-a-printed-scan) read PDF, DOCX, TXT and printed PNG or JPEG scans locally in the browser.

## Quick Start

**[Upgrading from Phase 9](docs/PHASE10.md#upgrade-from-phase-9)** · Back up PostgreSQL, stop the two BLIS servers and update your existing clone. Restart with your current database and mail settings. The API adds the reading list automatically. Dependencies and the optional Phase 9 passage index are unchanged. If you are coming from Phase 8, first follow the [Phase 9 upgrade](docs/PHASE9.md#upgrade-from-phase-8).

**Accounts** · Existing accounts keep their roles. New registration and password recovery require a code. The example below uses the backend terminal for fictional addresses only. For real delivery use the [SMTP instructions](docs/PHASE8.md#smtp-delivery) instead of console mode.

**Windows PowerShell** · Python 3.13 · Node.js 24 · PostgreSQL 19 for the existing Windows setup

**Already set up?** Check that PostgreSQL is running, then [start the backend](#3-start-the-backend) and [start the frontend](#4-start-the-frontend).

### 1. Open the project and check PostgreSQL

1. Extract the ZIP into a new folder or clone the repository. In VS Code, choose **File → Open Folder** and select the folder containing both `blis-backend` and `blis-frontend`.
2. Stop any older BLIS servers with **Ctrl+C**. Press **Win+R**, enter `services.msc` and start `postgresql-x64-19` if it is stopped.
3. Reuse the `blis` and `blis_test` databases on `127.0.0.1:5432`. Back up important data before upgrading. For a fresh install, [create the login and databases](SETUP.md#1-prepare-a-local-database) first.

Skip `BLIS-Database.cmd` for this setup. The [optional launcher](blis-backend/POSTGRESQL.md) uses a separate database on port `55432`.

### 2. Install dependencies once

Open **Terminal → New Terminal** in VS Code. Choose PowerShell and run these commands from the project root.

```powershell
cd blis-backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..\blis-frontend
npm.cmd ci
cd ..
```

### 3. Start the backend

In **Terminal 1**, start at the project root. Enter the password for the PostgreSQL role `blis` at the masked prompt. If you installed PostgreSQL elsewhere, adjust the `bin` path.

```powershell
cd blis-backend
$env:Path = "C:\Program Files\PostgreSQL\19\bin;$env:Path"
$env:PSYCOPG_IMPL = "python"
$secret = Read-Host "Password for the blis database role" -AsSecureString
```

Run the next block in the same terminal. Keep `DATABASE_URL` private.

```powershell
$pw = [Uri]::EscapeDataString([System.Net.NetworkCredential]::new("", $secret).Password)
$env:DATABASE_URL = "postgresql://blis:${pw}@127.0.0.1:5432/blis"
# Local demo only. Codes print in this terminal for @example.test accounts.
$env:BLIS_MAIL_MODE = "console"
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --timeout-keep-alive 30
```

Open the [API health check](http://127.0.0.1:8000/api/health). A response of `{"ok":true}` confirms that the API can reach PostgreSQL. Leave Terminal 1 running.

### 4. Start the frontend

Open **Terminal 2** with the **+** button. Run these commands from the project root.

```powershell
cd blis-frontend
npm.cmd run dev
```

Open **[BLIS at localhost:3000](http://localhost:3000)**. Select your portal and sign in. For a new demo citizen, use citizen@example.test, select **Send code**, read the eight digits in Terminal 1 and enter a password of at least 12 characters. Save a fictional case under **My cases**, refresh, then sign out and back in. The case should still appear.

**To stop BLIS**, press **Ctrl+C** in each terminal. Leave PostgreSQL running.

### Check section search

To search full passages with an English sentence model, [enable semantic search](docs/PHASE4.md). For follow-up questions scoped to a cited section, [install the optional local language model](docs/PHASE5.md). The standard setup supports the checks below.

Open **AI legal assistant** as a citizen and try the following searches. Refresh the page to confirm that saved results and citations remain visible.

| Search | Expected result |
|---|---|
| `Article 21A vs RTE 3` | Compare two official PDFs, then open the related RTE §32 guide |
| `Puttaswamy` | Article 21 and a Supreme Court decision on PDF page 546. Select **Save citation**, then open **Saved** |
| `मोफत वकील` | With the Marathi guide, LSA §12 and PDF page 11 |
| `BNS 303` | Citation to PDF page 88 |
| `Section 63` | A prompt to specify the Act |
| `BSA 63` | Citation to PDF page 30 |
| `RTI 6 vs RTI 7` | Compare two sections, then select **Download brief** |
| `ग्राहक तक्रार कशी करावी?` | With the Marathi guide, CPA §35 and PDF page 21 |

### Try the three portals

Choose **Citizen**, **Advocate** or **Administrator** before signing in. [Provision an administrator](SETUP.md#4-optional-staff-accounts) once. New advocates select **Apply for advocate access**. The administrator must open **Advocate verification** and **Approve access** before they can sign in. [Account and recovery guide](docs/PHASE8.md). Sign out before switching roles or use separate browser profiles.

1. As the advocate, save a professional profile and select **Request review**.
2. As the administrator, open **Advocate verification**, inspect the entry and choose **Approve**.
3. As the citizen, open **Find an advocate**, refresh and send an inquiry. A future time requests a 30-minute slot in IST.
4. As the advocate, refresh **Client inquiries**, enter a reply and accept. As the citizen, refresh **My requests** to see the reply.

A fresh directory is empty until a listing is approved. The bell retrieves current updates. Directory review does not verify professional credentials. See [the full walkthrough](docs/PHASE7.md) for privacy rules and cancellation.

## Implementation and tests

| Location | Purpose |
|---|---|
| [blis-frontend/src](blis-frontend/src) | Next.js routing, role workspaces, shared components and document processing |
| [blis-backend](blis-backend) | Sessions, permissions, portal operations, database schema and local retrieval |
| [blis-backend/corpus](blis-backend/corpus) | Versioned indexes, source manifests, judgment references and multilingual topic notes |
| [Browser tests](blis-frontend/tests) and [CI](.github/workflows/ci.yml) | Chromium workflows against a production build and disposable PostgreSQL database |
| [docs](docs) | Phase guides and validation history |

The browser calls same-origin API routes. Next.js forwards requests to FastAPI. The API checks the session, role, ownership and record version before protected changes. PostgreSQL stores saved records and prevents two accepted appointments for either participant in the same slot.

The Phase 10 suite includes 54 backend checks, 31 browser scenarios and a separate database restart check. Hosted checks skip optional model tests. See the [validation record](docs/VALIDATION.md) for scope and limitations. [Run the tests](SETUP.md#5-run-the-automated-tests) only on a disposable local database ending in `_test`.

## Phase guides

| Phase | Scope |
|---|---|
| 1–2 | Three responsive workspaces, authentication, role permissions, account isolation and PostgreSQL storage |
| [3](docs/PHASE3.md) | Statute lookup, source links and saved citizen citations |
| [4](docs/PHASE4.md) | Optional MiniLM passage search with NumPy or pgvector |
| [5](docs/PHASE5.md) | Optional Qwen selection of excerpts within a cited section |
| [6](docs/PHASE6.md) | Draft editing and export, document extraction, local judgment search and 530 IPC–BNS numeric pairs |
| [7](docs/PHASE7.md) | Case tracking, directory review, inquiries, appointments, account controls and audit history |
| [8](docs/PHASE8.md) | Portal selection, citizen verification, advocate applications, access decisions, account settings and password recovery |
| [9](docs/PHASE9.md) | Expanded sources, local passage ranking, multilingual reading guides, explicit follow-ups, comparison, brief export and OCR |
| [10](docs/PHASE10.md) | Constitutional articles, education and legal aid, four linked decisions, topic explorer and private reading lists |

## Limits and next work

- Case status and hearing dates are manual. There is no court synchronization, live precedent feed or automated professional verification. The interface and source texts use English. Always check OCR against the original scan.
- Source editions can become outdated. Model-selected excerpts and numeric correspondences need human review.
- Keep passwords, database URLs, model caches, uploaded documents and personal records out of Git. Before public use, address TLS, live email delivery checks, access limits, managed backups, privacy, load testing and independent security and legal review.
- Phase 10 was exercised on Linux with PostgreSQL 16. The earlier Windows checks are recorded separately. Public deployment remains pending.

## Earlier interface previews

<details>
<summary>View desktop and mobile screenshots from the earlier prototype</summary>

### Citizen Dashboard

![Citizen Dashboard](blis-frontend/docs/previews/citizen-dashboard.png)

### AI Legal Assistant

![AI Legal Assistant](blis-frontend/docs/previews/legal-chat.png)

### Mobile Interface

![Mobile Dashboard](blis-frontend/docs/previews/mobile-dashboard.png)

</details>

## Project Team

**Bachelor of Engineering - Computer Engineering**

| Team Member |
|---|
| Vedant Mawale |
| Vaibhav Sable |
| Atharv Jadhav |
| Tanisha Sharma |

**Project guide** · Prof. Manisha Patil

**Department** · Computer Engineering

**Institute** · Trinity College of Engineering and Research, Pune

**University** · Savitribai Phule Pune University

**Academic year** · 2026-2027

## Sources and contributions

[India Code](https://indiacode.gov.in/) supplies the dated statute editions. The [Phase 10 guide](docs/PHASE10.md#source-coverage) links the Constitution and four Supreme Court decisions to their official PDFs. The [mapping guide](docs/PHASE6.md) records the NCRB correspondence source and its limitations. The project has no live connection to court or professional registers.

Use a feature branch and a tested pull request for contributions. The team has not selected a formal software license.
