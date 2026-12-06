# BLIS — Bharat Legal Intelligence System

Responsive Next.js App Router frontend for the academic BLIS project. A complete interactive **UI prototype**, not a deployed legal service. Citizen, advocate and administrator workspaces share one design system.

## Run locally

Requirements: Node.js 20.9+ (22 recommended), npm and network access to the npm registry.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The home page is the citizen dashboard. Switch workspaces using the dropdown in the sidebar. On mobile, open the navigation menu first.

```bash
npm run typecheck
npm run build
npm start
# Optional browser tests
npx playwright install chromium
npm test
```

The dependencies could not be installed in the generation environment because registry access was unavailable. A lockfile is not supplied; commit the generated package-lock.json after a successful install and change CI to npm ci. The Next.js production build and included Playwright suite require a normal installation. A separate browser smoke test was performed against transpiled UI source using a locally available React runtime; see VALIDATION.md.

## GitHub

Unzip, open a terminal in `blis-frontend`, then:

```bash
git init -b main
git add .
git commit -m "Initial BLIS frontend UI"
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

Create an empty repository first. Do not commit `.env.local` or real case data. The ZIP includes `.github/workflows/ci.yml` to typecheck, build and run browser tests after dependency installation.

## UI coverage

- Citizen: overview, AI legal chat with sample responses and evidence-status dialog, case/activity workspace, statutory family lookup, precedent search preview, judgment summarization preview, draft creation and editable TXT export, document analysis preview, fictional advocate directory with filters, rights resources, settings.
- Advocate: overview, legal research, case workspace, inquiry inbox, drafting, judgments, documents, profile and settings.
- Administrator: overview, user management, verification queue, sources, templates, audit logs and settings. Tables are filterable, with detail dialogs.
- Shared: responsive sidebar, search tools, role switch, guest account preview, theme preference, language preference, notification dialog, accessible controls and empty/error states.

## Structure

`src/app`: Next layouts, routing and 404. `src/features/workspace`: application composition and demo state. `src/features/legal-chat`, `legal-tools`, `advocates`, `account`: domain screens. `src/shared/ui`: reusable UI and icons; `src/shared/styles`: CSS tokens and responsive styles. `src/config`: role and route metadata. `tests`: browser flows. The catch-all route is validated against the navigation registry; role segments are real navigable URLs, not security boundaries.

The UI uses TypeScript, React, Tailwind CSS entry point and custom semantic CSS. No UI component, query or state library is required for the mock. TanStack Query/Zustand, i18next and FastAPI are planned integration choices, not implemented dependencies. Feature code can import shared code; shared code cannot import features. Workspace composes features. The prototype uses React state only and does not persist data. All roles share demo activity in memory; never treat this as account isolation. Navigating away from feature forms resets them. Refresh resets demo state. English UI only; other language choices are preferences, not translations.

## Integration boundary and safety

No real login, registration, authorization, RAG/LLM calls, legal citation verification, OCR, court sync, advocate verification/contact, location tracking, persistent data, PDF/DOCX generation or notification services are connected. No real legal data is required or collected. File input selects local metadata only; files are not read or transmitted. All directory/admin records are fictional. Drafts are non-validated outlines exported as TXT. Links to official resources are research starting points, not verified citations. Do not deploy the prototype as an authoritative legal service.

Next steps: implement secure server-managed sessions and backend authorization; define typed FastAPI contracts; replace sample data with validated API responses; use TanStack Query for server state and clear user-specific caches on logout; add multilingual resources; implement backend evidence checks, secure document handling, consent, retention and review workflows. See the BLIS report for product requirements. No credentials or original project documents are included in this repository.
