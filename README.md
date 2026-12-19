# BLIS - Bharat Legal Intelligence System

**Phase 2 complete · Accounts, role-based access and saved workspaces**

![Next.js](https://img.shields.io/badge/Next.js-black?logo=next.js)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Status](https://img.shields.io/badge/Status-In_Development-orange)

## Project Overview

BLIS is an academic project for exploring Indian legal information. Citizens can register, sign in and save case titles, draft text, questions and preferences. Advocates and administrators have separate workspaces. Next.js serves the interface, FastAPI checks permissions, and PostgreSQL stores account data.

**Legal answers are still examples.** The next milestone is to retrieve official legal text and verify citations. Use fictional data while testing.

[Setup guide](SETUP.md) · [Validation results](blis-frontend/VALIDATION.md) · [Roadmap](#development-roadmap)

## Portal features and previews

### Citizen Portal

- Account registration and secure session-based authentication
- Personal case workspace and saved case titles
- AI legal chat interface with saved questions
- Preliminary legal document drafting interface
- IPC-to-BNS reference interface
- Semantic precedent search interface
- Judgment summarization interface
- Advocate discovery and profile filtering
- Know Your Rights library
- Responsive light and dark themes

### Advocate Portal

- Professional dashboard
- AI-assisted legal research interface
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

## Current Implementation

The following features use the live API and database.

- Public signup creates citizen accounts.
- Advocate and administrator accounts are provisioned by authorized staff.
- Sessions expire after eight hours and sign-out revokes the current session.
- Citizens can save case titles, draft text, chat questions and preferences.
- Advocate profiles are private to their owners.
- Citizen workspaces are isolated from each other.

Legal research, AI answers, document analysis, verification, notifications, inquiries and administrative records remain demonstration implementations.

## Quick Start

Use Git and Node.js 24. The automated tests use Python 3.12 and PostgreSQL 16. The manual Windows checks passed with Python 3.13 and PostgreSQL 19.

| Database setup | Instructions |
|---|---|
| Existing PostgreSQL service on port 5432 | [Windows setup](SETUP.md) includes database creation, a private password prompt and the PostgreSQL 19 driver settings. |
| Optional isolated PostgreSQL instance on port 55432 | [Local launcher](blis-backend/POSTGRESQL.md) uses separate data and credentials. It supports PostgreSQL 16–18. |

Choose one setup. Start FastAPI and confirm that [the health endpoint](http://127.0.0.1:8000/api/health) returns `{"ok":true}`. Keep the API terminal open. In a second PowerShell window at the repository root, run

```powershell
cd blis-frontend
npm ci
npm run dev
```

Open [BLIS](http://localhost:3000), register a citizen account, and save a fictional case under **My cases**. Refresh the page and sign back in to check persistence.

## Phase 2 verification

| Check | Result |
|---|---|
| PostgreSQL and FastAPI integration | 10 automated tests passed |
| Browser workflows across 27 navigation entries | 11 Playwright tests passed |
| Database and API restart | 1 persistence test passed |
| Windows desktop | 5 manual checks passed for case creation, refresh, sign-out and return, admin route restrictions and account isolation |

## User Interface

These screenshots show the earlier interface prototype.

### Citizen Dashboard

![Citizen Dashboard](blis-frontend/docs/previews/citizen-dashboard.png)

### AI Legal Assistant

![AI Legal Assistant](blis-frontend/docs/previews/legal-chat.png)

### Mobile Interface

![Mobile Dashboard](blis-frontend/docs/previews/mobile-dashboard.png)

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
| PostgreSQL | Account and user-workspace persistence |
| Argon2id | Password hashing |
| Database sessions | Authentication and authorization |
| Playwright | Browser testing |
| Git & GitHub | Version control |

### Planned

| Technology | Purpose |
|---|---|
| Vector database | Semantic legal retrieval |
| Redis | Caching and session support |
| Legal-BERT / BGE | Legal text embeddings |
| LLM | Natural-language response generation |
| RAG | Evidence-grounded legal assistance |
| BM25 | Lexical legal document retrieval |

Python, FastAPI, PostgreSQL and database sessions are implemented. Retrieval, cache and language-model components remain planned.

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
│   ├── provision.py
│   ├── requirements.txt
│   ├── schema.sql
│   ├── local_db.py
│   ├── test_local_db.py
│   └── test_api.py
├── SETUP.md
└── README.md
```

The project follows a feature-based frontend architecture to improve maintainability, scalability and modular development.

## Development Status

| Module | Status |
|---|---|
| Frontend design | Implemented |
| Citizen portal | UI prototype ready |
| Advocate portal | UI prototype ready |
| Administrator portal | UI prototype ready |
| Responsive interface | Implemented |
| Dark mode | Implemented |
| AI legal chat | Demonstration implementation |
| Statutory cross-referencing | UI prototype |
| Document drafting | Editable sample outlines, saved text and TXT export |
| Advocate discovery | Demonstration implementation |
| Authentication | Implemented |
| Role-based authorization | Implemented |
| PostgreSQL persistence | Implemented for accounts and saved workspaces |
| RAG integration | Planned |
| Frontend-backend integration | Implemented for accounts and saved workspaces |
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

- [ ] Prepare a versioned corpus from official Indian legal sources
- [ ] Evaluate pgvector and section-level embeddings with PostgreSQL
- [ ] Hybrid RAG implementation
- [ ] Citation verification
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

## Proposed legal knowledge sources

- [India Code](https://www.indiacode.nic.in/)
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
