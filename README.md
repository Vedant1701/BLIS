# BLIS - Bharat Legal Intelligence System

**Phase 6 · Statute search, source checks and document tools**

![Next.js](https://img.shields.io/badge/Next.js-black?logo=next.js)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Status](https://img.shields.io/badge/Status-In_Development-orange)

## Project Overview

BLIS is an academic project for exploring Indian legal information. Citizens can register, sign in and save case titles, draft text, questions and preferences. Advocates and administrators have separate workspaces. Next.js serves the interface, FastAPI checks permissions, and PostgreSQL stores account data.

**Try `BNS 303` in the citizen assistant or advocate research workspace.** BLIS links to the page where the section starts in the India Code PDF. Search covers 1,059 sections of BNS, BNSS and BSA in editions dated 6 October 2025. Selected sections include short explanatory notes. Check the original text and later amendments. Use fictional data while testing.

[Quick start](#quick-start) · [Setup and testing](SETUP.md) · [Section search](PHASE3.md) · [Semantic search](PHASE4.md) · [Local follow-ups](PHASE5.md) · [Document tools](PHASE6.md) · [Validation results](blis-frontend/VALIDATION.md) · [Roadmap](#development-roadmap)

## Quick Start

**Upgrading from Phase 3?** Keep your databases. Run `npm.cmd ci` in `blis-frontend` to install the new document tools. See [Phase 4](PHASE4.md) and [Phase 5](PHASE5.md) for optional local models.

**Windows PowerShell** · Python 3.13 · Node.js 24 · PostgreSQL 19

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
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Open the [API health check](http://127.0.0.1:8000/api/health). A response of `{"ok":true}` confirms that the API can reach PostgreSQL. Leave Terminal 1 running.

### 4. Start the frontend

Open **Terminal 2** with the **+** button. Run these commands from the project root.

```powershell
cd blis-frontend
npm.cmd run dev
```

Open **[BLIS at localhost:3000](http://localhost:3000)**. Sign in or create a citizen account with a password of at least 12 characters. Save a fictional case under **My cases**, refresh, then sign out and back in. The case should still appear.

**To stop BLIS**, press **Ctrl+C** in each terminal. Leave PostgreSQL running.

### Check section search

To search full passages with an English sentence model, [enable semantic search](PHASE4.md). For follow-up questions scoped to a cited section, [install the optional local language model](PHASE5.md). The standard setup supports the checks below.

Open **AI legal assistant** as a citizen and try the following searches. Refresh the page to confirm that saved results and citations remain visible.

| Search | Expected result |
|---|---|
| `BNS 303` | Citation to PDF page 88 |
| `Section 63` | A prompt to specify the Act |
| `BSA 63` | Citation to PDF page 30 |

## Portal features and previews

<details>
<summary>Citizen, advocate and administrator features</summary>

### Citizen Portal

- Account registration and secure session-based authentication
- Personal case workspace and saved case titles
- Statute search with saved questions, results and citations
- Preliminary legal document drafting interface
- IPC-to-BNS reference interface
- Word and phrase search across selected judgments
- Judgment summarization interface
- Advocate discovery and profile filtering
- Know Your Rights library
- Responsive light and dark themes

### Advocate Portal

- Professional dashboard
- Statute search with temporary results
- Case management workspace
- Client inquiry management
- Legal document drafting
- Judgment analysis
- Private professional profile management

### Administrator Portal

- Administrator dashboard
- User management interface
- Advocate verification workflow
- Legal source management
- Document template management
- Audit log interface
- Platform settings

</details>

## Current Implementation

The following features use the live API and database.

- Public signup creates citizen accounts.
- Advocate and administrator accounts are provisioned by authorized staff.
- Sessions expire after eight hours and sign-out revokes the current session.
- Citizens can save case titles, draft text, chat questions and preferences.
- Advocate profiles are private to their owners.
- Citizen workspaces are isolated from each other.

The assistant uses a local, versioned PostgreSQL index. Search works without an API key or additional services. Read [how retrieval works](PHASE3.md) for coverage and limits.

The [document tools](PHASE6.md) process selected files in the browser. Search covers the files you choose. Verification, notifications, inquiries and administrative records remain demonstrations.

## Phase 3 verification

On Linux, 16 API and retrieval tests, 13 browser tests and one restart test passed. The six retrieval tests also passed with pgvector enabled. An upgrade check preserved an existing Phase 2 account, case and question. See [test coverage](blis-frontend/VALIDATION.md).

## Phase 2 verification

| Check | Result |
|---|---|
| PostgreSQL and FastAPI integration | 10 automated tests passed |
| Browser workflows across 27 navigation entries | 11 Playwright tests passed |
| Database and API restart | 1 persistence test passed |
| Windows desktop | 5 manual checks passed for case creation, refresh, sign-out and return, admin route restrictions and account isolation |

## User Interface

<details>
<summary>View desktop and mobile screenshots from the earlier prototype</summary>

### Citizen Dashboard

![Citizen Dashboard](blis-frontend/docs/previews/citizen-dashboard.png)

### AI Legal Assistant

![AI Legal Assistant](blis-frontend/docs/previews/legal-chat.png)

### Mobile Interface

![Mobile Dashboard](blis-frontend/docs/previews/mobile-dashboard.png)

</details>

## Technology Stack

### Implemented

| Technology | Purpose |
|---|---|
| Next.js | Application framework and routing |
| React | Component-based user interface |
| TypeScript | Type-safe development |
| Tailwind CSS | Styling |
| CSS | Design tokens and responsive layouts |
| FastAPI | Backend REST API |
| MiniLM and ONNX Runtime | Optional local embeddings with NumPy or pgvector |
| PostgreSQL | Accounts, workspaces and indexed statute references |
| Qwen2.5 0.5B | Optional local selection of supporting extracts |
| Argon2id | Password hashing |
| Database sessions | Authentication and authorization |
| Playwright | Browser testing |
| Git & GitHub | Version control |

### Planned

| Technology | Purpose |
|---|---|
| Redis | Caching and session support |
| Legal-BERT / BGE | Legal text embeddings |
| Language model | Evaluate free-form answers against expert-reviewed references |
| BM25 | Lexical legal document retrieval |

Exact section lookup and keyword retrieval work without the optional model. See the [semantic search guide](PHASE4.md) for source checks and limitations.

## Planned system architecture

```mermaid
flowchart TD
    A[Citizen / Advocate / Administrator] --> B[Next.js Frontend]
    B --> C[FastAPI Backend]
    C --> D[Authentication and Authorization]
    C --> E[Legal Query Processor]
    E --> F[Hybrid RAG Engine]
    F --> G[Vector Database]
    F --> H[Legal Knowledge Base]
    F --> I[Large Language Model]
    I --> J[Citation Verification]
    J --> C
    C --> K[Document Generation]
    C --> L[Advocate Discovery]
    C --> M[PostgreSQL Database]
```

The architecture separates the frontend, backend, AI reasoning services and data storage.

## Repository Structure

<details>
<summary>View the project folders and files</summary>

```text
BLIS/
├── blis-frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── config/
│   │   ├── features/
│   │   │   ├── account/
│   │   │   ├── advocates/
│   │   │   ├── legal-chat/
│   │   │   ├── legal-tools/
│   │   │   └── workspace/
│   │   └── shared/
│   │       ├── styles/
│   │       └── ui/
│   ├── public/
│   ├── docs/
│   └── tests/
├── blis-backend/
│   ├── main.py
│   ├── research.py
│   ├── build_index.py
│   ├── corpus/
│   ├── test_research.py
│   ├── provision.py
│   ├── requirements.txt
│   ├── schema.sql
│   ├── local_db.py
│   ├── test_local_db.py
│   └── test_api.py
├── PHASE3.md
├── SETUP.md
└── README.md
```

</details>

## Development Status

| Module | Status |
|---|---|
| Frontend design | Implemented |
| Citizen portal | UI prototype ready |
| Advocate portal | UI prototype ready |
| Administrator portal | UI prototype ready |
| Responsive interface | Implemented |
| Dark mode | Implemented |
| Legal assistant | Section and topic search with India Code citations |
| Statutory cross-referencing | 530 IPC and BNS section pairs with NCRB link |
| Document drafting | Editable sample outlines, saved text, TXT and DOCX export |
| Advocate discovery | Demonstration implementation |
| Authentication | Implemented |
| Role-based authorization | Implemented |
| PostgreSQL persistence | Implemented for accounts, saved workspaces and section search |
| Retrieval-augmented follow-ups | Optional, extractive and scoped to one cited section |
| Frontend-backend integration | Implemented for accounts, saved workspaces and section search |
| Multilingual translation | Planned |
| Production deployment | Planned |

Validation details are documented in [blis-frontend/VALIDATION.md](blis-frontend/VALIDATION.md).

## Development Roadmap

- [x] Project requirements and research
- [x] System architecture design
- [x] Frontend UI design
- [x] Citizen, advocate and administrator workspaces
- [x] Responsive frontend implementation
- [x] FastAPI backend for accounts and saved workspaces
- [x] Authentication and role-based authorization
- [x] Frontend and backend integration
- [x] PostgreSQL database integration

### Phase 3 and beyond

- [x] Index section numbers, heading keywords and PDF pages for BNS, BNSS and BSA
- [x] Link search results to dated India Code editions and store citizen citations
- [x] Test PostgreSQL ranking with and without pgvector
- [x] Index section passages and add local semantic retrieval with and without pgvector
- [ ] Review later amendments and expand coverage beyond the indexed sections
- [x] Combine lexical and semantic search with local model selection of source excerpts
- [ ] Verify each generated claim against supporting text and obtain independent legal review
- [ ] Security and performance testing
- [ ] Production deployment

## Security and Privacy

- Passwords use Argon2id hashing.
- Server-side database sessions enforce role-based access.
- Citizen workspaces store only the authenticated user's data.
- Secrets and confidential legal documents must not be committed to Git.
- Public production use requires TLS, verified email and recovery, request limits, database migration and backup procedures, privacy review and independent security testing.

## Project Team

**Bachelor of Engineering - Computer Engineering**

| Team Member |
|---|
| Vedant Mawale |
| Vaibhav Sable |
| Atharv Jadhav |
| Tanisha Sharma |

**Project Guide:** Prof. Manisha Patil

**Department:** Computer Engineering

**Institute:** Trinity College of Engineering and Research, Pune

**University:** Savitribai Phule Pune University

**Academic Year:** 2026-2027

## Indexed and proposed legal knowledge sources

- [India Code](https://indiacode.gov.in/) · Three Acts indexed. The remaining sources are planned.
- [Supreme Court of India](https://www.sci.gov.in/)
- [eCourts Services](https://ecourts.gov.in/)
- [National Judicial Data Grid](https://njdg.ecourts.gov.in/)
- [Bar Council of India](https://www.barcouncilofindia.org/)
- [Indian Kanoon](https://indiankanoon.org/)

## Contributing

Create a separate feature branch, implement and test your changes, and submit a pull request for review before merging into the main branch.

## Legal Disclaimer

BLIS is an academic research and development project intended to provide educational legal information and preliminary procedural assistance.

It is not a substitute for professional legal advice, qualified legal representation or official court procedures. AI-generated outputs may contain inaccuracies and must be independently verified.

## License

Developed as an academic engineering project. A formal software license has not yet been selected.

---

**BLIS - Making Legal Knowledge Accessible, Intelligent and Reliable.**
