# # BLIS - Bharat Legal Intelligence System

**AI-Powered Legal Intelligence | Indian Legal Assistance | Retrieval-Augmented Generation**

![Next.js](https://img.shields.io/badge/Next.js-black?logo=next.js)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Status](https://img.shields.io/badge/Status-In_Development-orange)

## Project Overview

Bharat Legal Intelligence System (BLIS) is an academic, AI-assisted legal information platform designed to make Indian legal information more accessible, understandable and affordable.

The platform combines a modern Next.js interface with a FastAPI backend and PostgreSQL persistence. BLIS supports citizen, advocate and administrator experiences, while current legal intelligence features remain demonstrations pending retrieval and language-model integration.

## Key Features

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

The account milestone is implemented and supports PostgreSQL-backed users and role-based sessions:

- Public signup creates citizen accounts.
- Advocate and administrator accounts are provisioned by authorized staff.
- Sessions expire after eight hours and sign-out revokes the current session.
- Citizens can save case titles, draft text, chat questions and preferences.
- Advocate profiles are private to their owners.
- Citizen workspaces are isolated from each other.

Legal research, AI answers, document analysis, verification, notifications, inquiries and administrative records remain demonstration implementations.

## Quick Start

### Prerequisites

- Node.js 24
- Python 3.12
- PostgreSQL 16
- Git

Use the Windows PowerShell setup in [SETUP.md](SETUP.md). It includes database creation, staff account provisioning and automated test commands.

### Development services

Start the FastAPI backend:

```powershell
cd blis-backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:DATABASE_URL = "postgresql://blis:<password>@127.0.0.1:5432/blis"
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Start the Next.js frontend in a second terminal:

```powershell
cd blis-frontend
npm ci
npm run dev
```

Open <http://localhost:3000>. The API health check is available at <http://127.0.0.1:8000/api/health>.

For complete setup and test instructions, see [SETUP.md](SETUP.md).

## User Interface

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

## System Architecture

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
| Document drafting | Sample interface |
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
- [ ] Legal corpus preparation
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

## Legal Knowledge Sources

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
