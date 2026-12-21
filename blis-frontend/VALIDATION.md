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
