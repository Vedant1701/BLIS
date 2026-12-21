# Validation • 19 December 2026

Automated tests ran locally on Linux with Python 3.12, PostgreSQL 16, Node 24, Next.js 16 and headless Chromium. Test data was fictional.

| Check | Result |
|---|---|
| Fresh Python environment and pip check | Passed |
| PostgreSQL schema creation and repeat initialization | Passed |
| Staff provisioning command for both roles | Passed |
| Local PostgreSQL restart and data persistence | 1 passed |
| Account and workspace integration with PostgreSQL | 10 passed |
| Section search, citation integrity and permissions | 6 passed with plain PostgreSQL and again with pgvector |
| npm ci, strict TypeScript checks and production build | Passed |
| Playwright against Next.js production server, FastAPI and PostgreSQL | 13 passed |

The API suite checks validation, duplicate emails, role restrictions, cookie attributes, password and token storage, origin checks, session expiry and revocation, login throttling, separate accounts and history deletion. The browser suite exercises registration, bad credentials, refresh, logout across tabs, all 27 role navigation entries, case titles, draft editing and TXT download, question history, evidence labels, filters, private profile saving, mobile preferences, error handling and retry.

The retrieval tests exercise all 1,059 section references, example topic rankings, ambiguous and unsupported requests, a mismatched page, legacy history, saved results and permission checks. The two new browser checks cover mobile citations, a request missing the Act and transient advocate searches. The restart check now verifies saved source information.

A separate upgrade check loaded the prior schema with a fictional account, case and question, initialized the new version twice and checked that the existing records remained available. A separate PDF check located each numbered section start on the indexed page. These checks establish page locations and software behavior. Legal interpretation and later amendments need independent review.

Other legal tools still use sample outputs. HTTP failures for the two retry scenarios were simulated. These results cover local testing. Production deployment, independent security review, accessibility and load testing remain pending. The Python test client emits a non-fatal httpx deprecation warning.

## Phase 2 manual Windows verification

The project owner confirmed five checks on Windows with Python 3.13 and PostgreSQL 19. A citizen could save a fictional case, retrieve it after refresh and retrieve it again after signing out and back in. The citizen could not open the admin dashboard. A second citizen account could not see the first account’s case. This run used the existing database service and the Python implementation of Psycopg. The optional Windows launcher was not tested on Windows.

See [SETUP.md](../SETUP.md) for repeatable steps. Use a disposable database ending in _test.

## Phase 4 · 21 December 2026

Local Linux checks used Python 3.12, Node 24, PostgreSQL 16, headless Chromium and the pinned MiniLM CPU model. The builder encoded 3,475 vectors across 1,059 sections. With enhanced search enabled, 18 API and retrieval tests passed on plain PostgreSQL. All eight retrieval tests passed again with pgvector. Type checking, the production build, a database restart test and 14 browser checks passed, including a saved semantic result and its PDF excerpt after refresh.

The small paraphrase suite informed ranking adjustments. These are regression checks, not an independent accuracy evaluation. Later amendments and Windows model installation need separate verification.

## Phase 5 · 21 December 2026

Local tests with the real quantized Qwen model passed for a supported question, an unrelated question, optional model availability, role checks and a stale revision. The suite passed 20 API and retrieval tests, 10 repeated retrieval tests with pgvector, one database restart check, TypeScript, a production build and 15 browser checks. The model selects source excerpts. Extract membership does not prove that the output answers the question correctly.

## Phase 6 · 21 December 2026

All 16 browser checks passed locally with both optional models. Coverage includes reading a generated PDF, exporting a Word draft and reading it back, extracting TXT passages, invalid files, clearing documents, local judgment search, two-way section correspondence and a missing section. The file test checked for requests carrying a body during analysis. The production build, TypeScript, 20 backend tests, 10 repeated retrieval tests with pgvector and the restart test also passed.
