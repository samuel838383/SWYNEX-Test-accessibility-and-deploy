# Assumptions, Constraints & Decisions (Task 01 + Task 02 + Task 03)

**Project:** Retail Storefront (Simulated) — Catalog, Cart & Mock Product API  
**Data Classification:** Synthetic / Fictional Practice Data Only  
**Supplied Inputs:** `inputs/practice-data.csv`, `inputs/mock-input.json`, `inputs/data-dictionary.csv`, `inputs/validation-template.csv`

---

## 1. Input Schema & Catalog Assumptions (Preserved)

| Field | Type / Format | Meaning / Unit | Validation Constraint |
| --- | --- | --- | --- |
| `product_id` | Non-empty text | Synthetic identifier; preserved verbatim as text | Required, non-empty string |
| `name` | Non-empty text | Product display name (fictional value) | Required, non-empty string |
| `category` | Non-empty text | Product category (`Office`, `Electronics`, `Accessories`, `Home`) | Required, non-empty string |
| `price` | Finite number | Price in fictional practice units | Required, finite number `>= 0` |
| `stock` | Non-negative integer | Available inventory units | Required, integer `>= 0` |

### Key Input Findings Preserved
1. **Repeating `product_id` values:** `PRODUCT-001` through `PRODUCT-008` each appear 3 times across different categories and prices in both `practice-data.csv` and `mock-input.json`. Records are keyed internally by 1-based `recordIndex` (`Record #1`–`#24`) in both the catalog grid and shopping cart.
2. **Zero stock is valid in catalog:** `PRODUCT-005` (`Record #5`, `Office`, `price: 151`, `stock: 0`) renders as `"Out of stock (0 units)"` and cannot be added to the cart.
3. **No silent replacement of missing/invalid values:** Invalid rows are excluded from catalog cards and cart operations and surfaced in the Validation Diagnostics table.

---

## 2. Task 02 Cart Decisions & Constraints (Preserved)

- Cart line items are keyed by `recordIndex` (not `product_id` alone).
- `stock === 0` items are blocked (`OUT_OF_STOCK`).
- Quantities are bounded by `1 <= qty <= stock`; exceeding stock returns `EXCEEDS_STOCK` without clamping or silent modification; negative/non-integer quantities return `INVALID_QUANTITY`.
- Calculated subtotals (`lineTotal = price * quantity`, `subtotal = sum(lineTotal)`) are displayed in `practice units`.

---

## 3. Task 03 Mock Product API Integration Decisions

1. **Primary Data Source (`inputs/mock-input.json`):**
   - On page load, the storefront fetches the JSON equivalent `inputs/mock-input.json` via `fetchMockProducts()` (`src/api.js`) instead of synchronously embedding arrays, demonstrating async API loading while preserving CSV fallback support (`inputs/practice-data.csv`) and local file upload.
2. **Mock Fetch Lifecycle States (`loading`, `ok`, `partial`, `empty`, `error`):**
   - **`loading`:** Simulated async network latency (`350ms` default, selectable `0ms` or `1500ms`) triggers a live loading banner, animated skeleton cards in the catalog grid, and an `API: LOADING` status pill while the request is in flight.
   - **`empty`:** Fetching `inputs/synthetic-empty.json` (`[]`) transitions the UI to an explicit empty-response state (`0` cards, `EMPTY_RECORDS` diagnostic notice) without fabricating fallback records.
   - **`error`:** Simulated HTTP `503 Service Unavailable`, malformed JSON payload, or network/CORS failure renders a clear API error card with HTTP/error code, diagnostic message, and a **Retry Fetch** button—clearing stale catalog cards and cart state.
   - **`partial` / constraint violation:** Fetching `inputs/synthetic-constraint-violation.json` renders valid records while flagging every invalid row in the Validation Diagnostics table without silent defaults.
3. **Concurrency / Race-Condition Protection:**
   - Each new API request creates an `AbortController` and aborts any earlier in-flight request so rapid endpoint switching cannot overwrite newer results with stale responses.

---

## 4. Limitations

1. **Static File / Simulated API Only:** Endpoints are backed by local static JSON/CSV fixtures and simulated HTTP/malformed-response handlers rather than a live backend server or database.
2. **Browser `file://` CORS Restriction:** Browsers block `fetch()` of local `.json`/`.csv` files over `file://`; reviewers should run `python -m http.server 8080` (or use **Load Local File**) and simulated error/malformed endpoints also work without network files.
3. **In-Memory Cart & Session State:** Reloading or switching API endpoints resets the cart so stale items from previous payloads cannot persist.
4. **Synthetic Practice Data Only:** Prices have no real currency symbol in `data-dictionary.csv`, so totals remain labeled in `practice units`.
