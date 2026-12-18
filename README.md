# SWYNEX Retail Storefront (Simulated) — Task 03: Integrate Mock Product API

Simulated retail storefront built on the Task 01 responsive catalog and Task 02 shopping cart baseline, integrating an asynchronous mock product API (`src/api.js`) that fetches `inputs/mock-input.json` and handles `loading`, `empty`, `error`, and constraint-violation states.

All product records in this repository are synthetic practice data. There are no real customer accounts, credentials, API keys, or payment integrations.

## Tools Used

- HTML5, CSS3 (CSS Grid, Flexbox, animated skeleton placeholders, status badges)
- Modular ES6+ JavaScript (`src/api.js`, `src/catalog.js`, `src/cart.js`, `src/app.js`)
- Node.js (`node:test` and `node:assert/strict`) for automated API, cart, and catalog validation with zero external dependencies

## Original-to-Output Workflow

1. **Supplied Inputs & Synthetic JSON Fixtures (`inputs/`)**:
   - `inputs/mock-input.json` (supplied 24-record JSON equivalent of `practice-data.csv`)
   - `inputs/practice-data.csv` and `inputs/data-dictionary.csv` (original CSV input and field definitions)
   - `inputs/validation-template.csv` (original test template)
   - `inputs/synthetic-empty.json` (`[]`) and `inputs/synthetic-constraint-violation.json` (labeled synthetic JSON fixtures for `T02` and `T03`)
2. **Mock Product API Client (`src/api.js`)**:
   - `fetchMockProducts()` performs async `fetch()` against the JSON endpoint with configurable simulated latency (`0ms`, `350ms`, `1500ms`) and `AbortController` request cancellation.
   - Supports normal `200 OK` JSON payloads, empty `[]` payloads, constraint-violation payloads, simulated `HTTP 503 Service Unavailable`, malformed JSON payloads, and network/CORS error handling.
3. **Validation & Cart Modules (`src/catalog.js`, `src/cart.js`)**:
   - Validates every record (`product_id`, `name`, `category`, `price`, `stock`) without silently replacing missing or invalid values.
   - Preserves repeating `product_id` entries (`PRODUCT-001`–`PRODUCT-008`) by `recordIndex` and enforces `1 <= qty <= stock` cart limits with live subtotal calculation in `practice units`.
4. **API-Integrated UI (`index.html`, `src/styles.css`, `src/app.js`)**:
   - **Loading state:** Shows `API: LOADING...` badge, spinner banner, and 6 animated skeleton cards in the grid while waiting on the response.
   - **Empty state:** Shows `API: 200 EMPTY`, `EMPTY_RECORDS` notice, and a button to reload the default endpoint without fabricating items.
   - **Error state:** Shows `API: ERROR (HTTP 503)` / parse error card with diagnostic details and a **Retry API Fetch** button.

## Project Structure

```text
SWYNEX/
├── index.html
├── src/
│   ├── api.js
│   ├── app.js
│   ├── cart.js
│   ├── catalog.js
│   └── styles.css
├── inputs/
│   ├── data-dictionary.csv
│   ├── mock-input.json
│   ├── practice-data.csv
│   ├── synthetic-constraint-violation.csv
│   ├── synthetic-constraint-violation.json
│   ├── synthetic-empty.csv
│   └── synthetic-empty.json
├── docs/
│   └── assumptions-and-decisions.md
├── tests/
│   ├── api.test.mjs
│   ├── cart.test.mjs
│   └── catalog.test.mjs
├── validation/
│   ├── screenshots/
│   │   ├── t01-catalog-grid.png
│   │   ├── t03-constraint-violation.png
│   │   ├── task02-cart-constraint.png
│   │   ├── task02-cart-demo.png
│   │   ├── task03-api-error.png
│   │   └── task03-api-loaded.png
│   ├── test-run-log.txt
│   └── validation-results.csv
└── README.md
```

## How to Run Locally

Start a local static server from the project root so the browser can fetch `inputs/mock-input.json`:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`. Use the **Mock Product API Endpoint** and **Simulated Latency** dropdowns (or **Refetch API**) to observe loading skeletons, normal JSON load, empty responses, constraint violations, and HTTP 503 / malformed JSON errors. Opening `index.html` over `file://` triggers a browser CORS notice (`BROWSER_CORS_BLOCK`) with a working **Load Local File** fallback.

### Run Automated Tests

```bash
node --test tests/catalog.test.mjs tests/cart.test.mjs tests/api.test.mjs
```

## Assumptions & Limitations

Detailed decisions are documented in [`docs/assumptions-and-decisions.md`](docs/assumptions-and-decisions.md):

- **Simulated backend:** Endpoints read local JSON/CSV fixtures and simulated error responses rather than a live database server.
- **No silent defaults:** Invalid API rows are rejected and shown in the diagnostics table rather than filled with placeholder values.
- **In-memory session:** Cart state resets on page reload or endpoint switch.

## Validation Results

All 14 automated tests pass across the API, cart, and catalog suites (`node --test tests/catalog.test.mjs tests/cart.test.mjs tests/api.test.mjs`), and browser checks verified live loading, empty, constraint-violation, and HTTP 503 error states.

| Test ID | Case | Expected | Observed | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| `T01` | Normal mock JSON fetch & loading state | Skeletons while loading, then 24 valid cards | Showed `API: LOADING...` + 6 skeletons, then `API: 200 OK` (24 cards, 0 issues) | PASS | [test-run-log.txt](validation/test-run-log.txt), [task03-api-loaded.png](validation/screenshots/task03-api-loaded.png) |
| `T02` | Empty JSON API payload (`[]`) | `0` cards, explicit empty-response state | Showed `API: 200 EMPTY`, `EMPTY_RECORDS`, 0 cards | PASS | [test-run-log.txt](validation/test-run-log.txt) |
| `T03` | Constraint violations & API errors | Flag invalid rows; show retryable error state on 503/parse fail | `violation-json` flagged 4 issues; `http-error` showed `HTTP_503` + `Retry API Fetch` | PASS | [test-run-log.txt](validation/test-run-log.txt), [task03-api-error.png](validation/screenshots/task03-api-error.png) |

Full validation log: [`validation/validation-results.csv`](validation/validation-results.csv)
