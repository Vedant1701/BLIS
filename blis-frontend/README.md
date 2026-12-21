# BLIS frontend

The Next.js frontend requires the FastAPI service and PostgreSQL. Follow the [Windows setup and test guide](../SETUP.md).

The browser calls same-origin /api routes. Next.js forwards them to BACKEND_API_URL, which defaults to http://127.0.0.1:8000. Restart the development server or rebuild when changing that value. The API owns authentication and role checks. The assistant and advocate research view use [the section index](../docs/PHASE3.md). See [document tools](../docs/PHASE6.md) for browser-based extraction, judgment search and DOCX export.

Navigation is defined in src/config/navigation.ts. The workspace loads its authenticated snapshot in src/features/workspace/index.tsx. Browser tests exercise all three roles against the production build using a disposable local database.
