# Validation • 19 December 2026

Base commit ea4452542e501016ff31e3a191d45aea15da0984. Tests ran locally on Linux with Python 3.12, PostgreSQL 16, Node 24, Next.js 16 and headless Chromium. Test data was fictional.

| Check | Result |
|---|---|
| Fresh Python environment and pip check | Passed |
| PostgreSQL schema creation and repeat initialization | Passed |
| Staff provisioning command for both roles | Passed |
| API integration tests with PostgreSQL | 10 passed |
| npm ci, strict TypeScript checks and production build | Passed |
| Playwright against Next.js production server, FastAPI and PostgreSQL | 11 passed |

The API suite checks validation, duplicate emails, role restrictions, cookie attributes, password and token storage, origin checks, session expiry and revocation, login throttling, separate accounts and history deletion. The browser suite exercises registration, bad credentials, refresh, logout across tabs, all 27 role navigation entries, case titles, draft editing and TXT download, question history, evidence labels, filters, private profile saving, mobile preferences, error handling and retry.

Browser tests validate the behavior of the sample legal tools only. They do not establish legal accuracy. HTTP failures for the two retry scenarios were simulated. No production deployment, hosted GitHub Actions run, Windows execution, independent security review, accessibility audit or load test was performed. The Python test client emits a non-fatal httpx deprecation warning.

See [SETUP.md](../SETUP.md) for repeatable steps. Use a disposable database ending in _test.
