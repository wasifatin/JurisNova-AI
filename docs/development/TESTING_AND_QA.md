# Regression tests

## Backend

Install the backend requirements, then run the command below from the backend folder. The test fixture creates temporary SQLite and upload paths and enables the demo dataset. Tests cover the API, investigation workflow, streaming progress, scoring, document ingestion, audit exports and local benchmark.

    python -m pytest -q

## Frontend

From the frontend folder, run the following commands with the backend Python environment active. The browser suite starts its own isolated API and Next.js servers on ports 8000 and 3198. Stop other local servers on those ports before testing. Leave NEXT_PUBLIC_API_URL and API_ORIGIN unset when building for local tests.

    npm ci
    npm run lint
    npm run typecheck
    npm run build
    npm test
    npm run test:release

The tests use installed Edge on Windows or Playwright Chromium elsewhere. Install the latter with npx playwright install chromium if needed. Set TEST_PYTHON to the backend Python executable when the environment is not activated.

Run npm run api:types against a local API on port 8000 to refresh API types. Response shapes without detailed OpenAPI schemas are maintained in src/lib/contracts.ts.
