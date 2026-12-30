# BLIS validation record

## Phase 10 · 30 December 2026

The [Phase 10 guide](PHASE10.md) covers the upgrade, manual checks and source maintenance. Run [the automated suite](../SETUP.md#5-run-the-automated-tests) against a disposable database. GitHub runs the standard installation and skips model-dependent checks. See [Actions](https://github.com/Vedant1701/BLIS/actions) for the result on each commit.

| Area | Local verification on Linux and PostgreSQL 16 |
|---|---|
| API and retrieval | 54 checks passed with the local MiniLM and Qwen models enabled. The 20 research tests passed again with pgvector. The second run repeats coverage. |
| Source integrity | All 12 PDF hashes matched. Rebuilt the 550 new page references in memory and matched the checked-in index. Checked text markers on all four judgment pages. Tested the 1,197 earlier references, the 550 new ones, related links and all 26 additions in Hindi and Marathi. |
| Error handling | Checked missing and omitted entries, malformed article numbers, stale context, inconsistent comparisons, unlisted judgments, simulated download errors, cross-account isolation and rejection of invalid saves. Preserved the question mark in an evidence query after a regression changed its first match. |
| Frontend | Type checking and the production build passed. A focused run of ten Chromium scenarios passed with the optional models, OCR, private bookmarks, judgment links and export, admin review and a 390-pixel comparison. The full suite contains 31 scenarios. |
| Upgrade | Initialized a Phase 9 database with a fictional account, case, draft, saved result and BSA review. After repeated Phase 10 startup the original data remained, new sources awaited review and an Article 21A bookmark persisted. |
| Restart | A separate PostgreSQL and API restart test confirmed that the case, draft, chat and reading list survived restart, logout and sign-in. The local launcher checks all eleven required tables. |

The source checks show that the index matches the selected files. They cannot establish whether later law changes the answer. The sample questions are regression tests. Independent legal and language review, physical devices, Windows execution of Phase 10, live SMTP, load testing and public deployment remain outside these runs.

## Phase 9 · 29 December 2026

Run [the standard checks](../SETUP.md#5-run-the-automated-tests) against a disposable database. The CI suite has 48 backend tests and 28 browser scenarios, including model-dependent tests that skip on a basic install. See [GitHub Actions](https://github.com/Vedant1701/BLIS/actions) for the result for each commit.

| Area | Local verification |
|---|---|
| Retrieval | Built 4,009 vectors from the five pinned editions. Checked all 1,197 section links against the index, 24 fixed English, Hindi and Marathi queries against expected first results and PDF pages, and eight English semantic queries. Highlighted sentences were checked against their source passages. |
| Error handling | Checked invalid references, incomplete comparisons, age of saved references, out-of-range navigation, unsupported languages, tampered page numbers and simulated source download failures. |
| Browser | Exercised source comparison, context and clearing, reload, export without the question, Advocate privacy, phone layout, semantic lookup and local model follow-ups in Chromium. Read synthetic English, Hindi and Marathi PNGs and an English image-only PDF with real OCR. Rejected an invalid JPEG. Checked for external requests and request bodies during processing. |
| Upgrade | Created a Phase 8 fixture in a fresh PostgreSQL 16 cluster and ran Phase 9 startup repeatedly. Verified login, retained case, draft and original citation, new CPA lookup and a fresh source review flag. A separate temporary cluster restart check passed. |

To include the two printed Devanagari samples, install Noto Sans Devanagari and set `$env:BLIS_TEST_DEVANAGARI = "1"` before running Playwright. The browser test also fails on unexpected console errors.

The [research fixtures](../blis-backend/test_research.py) measure regression on known examples. They do not estimate accuracy on unseen questions. The page checks compare with the manifest and index. Independent legal review of each provision, OCR accuracy on real documents, Windows execution, live mailbox delivery and load testing remain open. See the [Phase 9 guide](PHASE9.md) for model setup and coverage.

## Phase 8 · 23 December 2026

The [account guide](PHASE8.md) describes the demo and SMTP modes. The [GitHub workflow](https://github.com/Vedant1701/BLIS/actions) runs the standard installation without optional models. Use the run for the relevant commit to check its final result.

| Coverage | Checks |
|---|---|
| API and research | The 36 existing tests plus 8 [onboarding tests](../blis-backend/test_onboarding.py) cover registration, wrong portal, rejection and resubmission, stale review, approval, privacy, identity updates, expiration, replacement, attempt limits, session revocation, console restrictions and simulated SMTP success and failure. |
| Browser | The suite contains 26 scenarios. The three new scenarios cover an application and its approval, recovery with a saved name change, and verification of a provisioned administrator. The disposable test server captures codes in a temporary inbox outside the repository. |
| Migration and persistence | The Phase 7 upgrade simulation retained a fictional account, case, draft, question and private advocate profile after repeated startup. The separate temporary cluster restart test passed. |

Local backend checks passed on Linux with PostgreSQL 16, including an eight-test onboarding rerun and ten repeated retrieval checks with pgvector. A separate loopback test delivered all four message types to an isolated SMTP sink using STARTTLS. Automated tests do not send external mail. Live provider acceptance, mailbox delivery, independent enrolment checks and the Windows installation need separate verification.

## Phase 7 · 21 December 2026

**Local result** · 60 distinct automated tests passed with no skips on the final run. Ten retrieval tests were repeated after enabling pgvector. The upgrade simulation and build checks are separate.

The test environment used Linux, Python 3.12, Node.js 24, Next.js 16, a disposable PostgreSQL 16 cluster and headless Chromium. Both optional models were available locally. No production records were used.

| Suite | Passed | Coverage |
|---|---:|---|
| [Accounts](../blis-backend/test_api.py) | 10 | Registration, credentials, cookie flags, origin, session expiry and revocation, ownership, rate limits and history |
| [Research](../blis-backend/test_research.py) | 10 | 1,059 locators, exact lookup, abstention, citations, model and index failures, local follow-ups |
| [Portals](../blis-backend/test_portals.py) | 16 | Case tracking, review decisions, concurrent appointments, privacy, account state, validation and database failures |
| [Browser](../blis-frontend/tests/workspace.spec.ts) | 23 | All 27 navigation entries, sign-in, three-role handoff, drafts, saved research, documents, mobile widths and recovery |
| [Restart](../blis-backend/test_local_db.py) | 1 | Cluster restart, stored case edits, session, draft and citation recovery |

## Risk-based test matrix

| Area | Scenario | Observed outcome |
|---|---|---|
| Role access | Register as staff, open the wrong dashboard, use admin commands as another role | Invalid registration rejected, browser returned to authorized dashboard, protected actions denied |
| Account change | Switch accounts, then retry an older tab's write or portal refresh | Current identity remained discoverable. Stale requests returned 409. |
| Session control | Disable a signed-in user, restore access, reuse the old session | Disabled login failed, restoration required a fresh login |
| Case tracking | Change a title, notes, date and status, then reload, cancel deletion and confirm it | Edits persisted. Only the confirmed delete removed the case. |
| Invalid data | Blank, oversized, unexpected or null-byte fields, invalid leap dates and extreme IDs | Invalid requests returned 422. The leap date 2028-02-29 and boundary-length notes succeeded. |
| Tab conflict | Save from a second tab after editing in the first | The second tab retained unsaved input. A reload showed the first save. |
| Directory | Submit, reject, resubmit, approve, edit, withdraw and attempt a stale approval | Only the approved enabled version appeared. Revisions blocked stale approvals. |
| Scheduling | Send a past time, a duplicate, an invalid minute and a request that expired before acceptance | Invalid times and duplicates were rejected. The browser retained the inquiry subject. |
| Concurrency | Two citizens requested one advocate slot. Two threads accepted concurrently. | One acceptance succeeded and one returned 409. Cancelling released the slot. A second test checked a citizen across two advocates. |
| Inquiry privacy | Read as an unrelated account, save private notes, then clear personal history | Only participants saw the shared request. Only the assigned advocate received the note text. Shared history survived. |
| Admin content | Hide and restore an outline, record and reopen source review | Citizen choices reflected availability after reload. Audit history recorded the action. |
| Failure recovery | Unreachable database, simulated 503, interrupted profile save | API returned a short 503 response, no failed case persisted, users could retry without losing text |
| Research | Refresh saved citations, ask ambiguous and unrelated questions, test a stale or incorrect source | Saved evidence persisted and unsupported requests did not produce an invented extract |
| File processing | PDF extraction, DOCX export and re-read, TXT passages, invalid files and local judgment search | Browser reported invalid inputs, read valid samples and kept document analysis local during the checked flow |
| Responsive UI | Exercise account controls, inquiries and cancellation at widths of 360, 375 and 390 CSS pixels | Checked pages fit horizontally. These are viewport checks in Chromium. |

## Reproduction and limitations

1. Follow [the setup guide](../SETUP.md#5-run-the-automated-tests) using a disposable local database. Both optional models have separate setup steps in [Phase 4](PHASE4.md) and [Phase 5](PHASE5.md). Set both browser test flags there for the model-enabled run.
2. To repeat retrieval checks with pgvector, use a disposable database with the extension installed and enabled, then run the research suite again. The ten repeated checks are excluded from the total of 60.
3. The optional restart test uses a separate temporary cluster and requires free ports 8000 and 55432. See [the local database guide](../blis-backend/POSTGRESQL.md).

An additional upgrade check initialized an isolated copy of the Phase 6 schema with a fictional citizen, private advocate profile, case, draft and question. Repeated Phase 7 startup preserved these records and allowed editing the existing case. TypeScript and the production build passed. The hosted workflow runs the standard installation and skips model-dependent checks.

During development, the single-practice directory filter and account-switching check required fixes. The browser tests now distinguish the inquiry form alert from the framework route announcement and select the client control by accessible role. The Python test client emits a non-blocking HTTPX deprecation warning.

These results cover the specified scenarios. They do not establish current law, answer accuracy, professional credentials or readiness for sensitive records. Windows Phase 7, physical phones, Firefox, Safari, assistive technology, large-scale load, backup restoration and external security review remain unverified. The API outage test used an unreachable local database address. Browser network failures were simulated.

## Historical results through Phase 3 · 19 December 2026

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
