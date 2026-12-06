# ⚖️ BLIS — Bharat Legal Intelligence System

**AI-Powered Legal Intelligence | Indian Legal Assistance | Retrieval-Augmented Generation**

![Next.js](https://img.shields.io/badge/Next.js-black?logo=next.js)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Status](https://img.shields.io/badge/Status-In_Development-orange)

## 📌 About the Project

Bharat Legal Intelligence System (BLIS) is an AI-powered legal assistance platform designed to make Indian legal information more accessible, understandable and affordable for citizens and legal professionals.

BLIS aims to combine Retrieval-Augmented Generation (RAG), Natural Language Processing (NLP), semantic search and Large Language Models (LLMs) to provide citation-grounded legal information, preliminary document drafting, judgment analysis and verified advocate discovery.

The platform is designed to bridge the gap between complex Indian legal provisions and ordinary citizens through a modern, user-friendly interface.

## 🎯 Project Objectives

- Democratize access to Indian legal knowledge.
- Provide understandable, citation-grounded legal information.
- Reduce AI hallucinations through retrieval and citation verification.
- Support statutory cross-referencing between legacy and current Indian laws.
- Simplify legal research and judgment analysis.
- Assist users in preparing preliminary legal documents.
- Help citizens discover verified legal professionals.
- Support multilingual and accessible legal assistance.

## ✨ Key Features

### Citizen Portal

- AI legal assistant with citation display.
- Legal conversation and case history.
- IPC to BNS statutory cross-referencing.
- Semantic precedent search.
- Judgment summarization.
- Legal document drafting.
- Document analysis and upload interface.
- Advocate discovery and filtering.
- Know Your Rights library.
- Light and dark mode.
- Responsive desktop and mobile interface.

### Advocate Portal

- Professional dashboard.
- AI-assisted legal research.
- Case management workspace.
- Client inquiry management.
- Legal document drafting.
- Judgment analysis.
- Professional profile management.

### Administrator Portal

- Administrator dashboard.
- User management.
- Advocate verification interface.
- Legal source management.
- Document template management.
- Audit log interface.
- Platform settings.

**Note:** These interfaces currently use demonstration data. Live functionality will be connected during backend development.

## 🖥️ User Interface

### Citizen Dashboard

![Citizen Dashboard](blis-frontend/docs/previews/citizen-dashboard.png)

### AI Legal Assistant

![AI Legal Assistant](blis-frontend/docs/previews/legal-chat.png)

### Mobile Interface

![Mobile Dashboard](blis-frontend/docs/previews/mobile-dashboard.png)

## 🛠️ Technology Stack

### Frontend — Current

| Technology | Purpose |
|---|---|
| Next.js | Application framework and routing |
| React | Component-based user interface |
| TypeScript | Type-safe development |
| Tailwind CSS | Styling |
| CSS | Design tokens and responsive layouts |
| Playwright | Browser testing |
| Git & GitHub | Version control |

### Backend — Planned

| Technology | Purpose |
|---|---|
| Python | Backend development |
| FastAPI | REST API services |
| PostgreSQL | Structured data storage |
| Vector Database | Semantic legal retrieval |
| Redis | Caching and session management |
| Legal-BERT / BGE | Legal text embeddings |
| LLM | Natural-language response generation |
| RAG | Evidence-grounded legal assistance |
| BM25 | Lexical legal document retrieval |
| JWT / OAuth2 | Authentication and authorization |

The final backend technology selections will be confirmed during implementation.

## 🏗️ System Architecture

The proposed BLIS architecture separates the frontend, backend, AI reasoning services and data storage.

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

## 📂 Repository Structure

```text
BLIS/
│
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
│   ├── tests/
│   ├── package.json
│   ├── next.config.ts
│   ├── tsconfig.json
│   └── README.md
│
├── blis-backend/    # Planned
│
└── README.md
```

The project follows a feature-based architecture to improve maintainability, scalability and modular development.

## 🚀 Getting Started

### Prerequisites

Ensure the following software is installed:

- Node.js 22 recommended
- npm
- Git
- Visual Studio Code or another code editor

### 1. Clone the Repository

```bash
git clone https://github.com/Vedant1701/BLIS.git
```

### 2. Navigate to the Frontend

```bash
cd BLIS/blis-frontend
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

### 5. Open the Application

Visit:

http://localhost:3000

The citizen dashboard is the default workspace. Use the sidebar workspace selector to switch between citizen, advocate and administrator interfaces.

## 🧪 Testing and Build

Check TypeScript:

```bash
npm run typecheck
```

Create a production build:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

Run browser tests:

```bash
npx playwright install chromium
npm test
```

## 📊 Development Status

| Module | Status |
|---|---|
| Frontend design | Implemented |
| Citizen portal | UI prototype ready |
| Advocate portal | UI prototype ready |
| Administrator portal | UI prototype ready |
| Responsive interface | Implemented |
| Dark mode | Implemented |
| AI legal chat | Demo implementation |
| Statutory cross-referencing | UI prototype |
| Document drafting | Sample outlines |
| Advocate discovery | Demo implementation |
| Authentication | Planned |
| FastAPI backend | Planned |
| RAG integration | Planned |
| Database integration | Planned |
| Frontend-backend integration | Planned |
| Multilingual translation | Planned |
| Deployment | Planned |

## 🗺️ Development Roadmap

- [x] Project requirements and research
- [x] System architecture design
- [x] Frontend UI design
- [x] Citizen, advocate and administrator workspaces
- [x] Responsive frontend implementation
- [ ] Backend API development
- [ ] Authentication and role-based authorization
- [ ] Legal corpus preparation
- [ ] Hybrid RAG implementation
- [ ] Citation verification
- [ ] Frontend and backend integration
- [ ] Database integration
- [ ] Security and performance testing
- [ ] Production deployment

## 🔒 Security and Privacy

BLIS aims to incorporate:

- Secure authentication.
- Role-based access control.
- Encrypted legal document storage.
- Personal information protection.
- Consent-based location access.
- Verified legal sources.
- Auditable legal response generation.
- Privacy-conscious data handling.

Never commit API keys, passwords, environment secrets or confidential legal documents to this repository.

## 👥 Project Team

**Bachelor of Engineering — Computer Engineering**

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

**Academic Year:** 2026–2027

## 📚 Legal Knowledge Sources

Proposed legal knowledge sources include:

- [India Code](https://www.indiacode.nic.in/)
- [Supreme Court of India](https://www.sci.gov.in/)
- [eCourts Services](https://ecourts.gov.in/)
- [National Judicial Data Grid](https://njdg.ecourts.gov.in/)
- [Bar Council of India](https://www.barcouncilofindia.org/)
- [Indian Kanoon](https://indiankanoon.org/)

## 🤝 Contributing

Project contributors should create a separate feature branch, implement and test their changes, and submit a pull request for review before merging into the main branch.

## ⚠️ Legal Disclaimer

BLIS is an academic research and development project intended to provide educational legal information and preliminary procedural assistance.

It is not a substitute for professional legal advice, qualified legal representation or official court procedures. AI-generated outputs may contain inaccuracies and must be independently verified.

## 📄 License

Developed as an academic engineering project. A formal software license has not yet been selected.

---

**BLIS — Making Legal Knowledge Accessible, Intelligent and Reliable.**
