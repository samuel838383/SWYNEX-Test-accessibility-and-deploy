# SWYNEX Retail Storefront (Simulated) — Task 02: Cart Interactions

Simulated retail storefront built on the Task 01 responsive catalog baseline, adding interactive shopping cart controls (add, remove, quantity limits, and calculated subtotals) using the supplied synthetic practice dataset.

All product records in this repository are synthetic practice data. There are no real customer accounts, credentials, API keys, or payment integrations.

## Tools Used

- HTML5, CSS3 (CSS Grid, Flexbox, sticky cart sidebar)
- Modular ES6+ JavaScript (`src/catalog.js`, `src/cart.js`, `src/app.js`)
- Node.js (`node:test` and `node:assert/strict`) for automated validation with zero external dependencies

## Original-to-Output Workflow

1. **Supplied Inputs (`inputs/`)**:
   - `inputs/practice-data.csv` and `inputs/mock-input.json` (24 practice records, 5 fields: `product_id`, `name`, `category`, `price`, `stock`)
   - `inputs/data-dictionary.csv` (field definitions and units)
   - `inputs/validation-template.csv` (original test template)
   - `inputs/synthetic-empty.csv` and `inputs/synthetic-constraint-violation.csv` (synthetic validation fixtures for `T02` and `T03`)
2. **Catalog Parsing & Validation (`src/catalog.js`)**:
   - Parses CSV or JSON input and checks required fields, numeric `price >= 0`, and integer `stock >= 0` without silently replacing missing or invalid values.
3. **Cart State & Limits (`src/cart.js`)**:
   - Keys cart items by `recordIndex` so repeating `product_id` values (`PRODUCT-001` through `PRODUCT-008`) do not collide.
   - Blocks `stock === 0` additions (`OUT_OF_STOCK`), caps quantities at `product.stock` (`EXCEEDS_STOCK`), rejects negative or fractional quantities (`INVALID_QUANTITY`), and calculates per-line totals and cart subtotal in `practice units`.
4. **Storefront & Cart Demo (`index.html`, `src/styles.css`, `src/app.js`)**:
   - Desktop renders the responsive catalog grid alongside a sticky Shopping Cart sidebar; tablet and mobile stack the cart cleanly above the grid.
   - Each product card includes an **Add to Cart** button that reflects `Out of Stock` or `Max Stock in Cart (qty/stock)` limits.
   - Cart rows include `-` / `+` steppers, a numeric quantity input that triggers inline constraint alerts if exceeded, a **Remove** button, **Clear Cart**, and live subtotal calculation.

## Project Structure

```text
SWYNEX/
├── index.html
├── src/
│   ├── app.js
│   ├── cart.js
│   ├── catalog.js
│   └── styles.css
├── inputs/
│   ├── data-dictionary.csv
│   ├── mock-input.json
│   ├── practice-data.csv
│   ├── synthetic-constraint-violation.csv
│   ├── synthetic-empty.csv
│   └── validation-template.csv
├── docs/
│   └── assumptions-and-decisions.md
├── tests/
│   ├── cart.test.mjs
│   └── catalog.test.mjs
├── validation/
│   ├── screenshots/
│   │   ├── t01-catalog-grid.png
│   │   ├── t03-constraint-violation.png
│   │   ├── task02-cart-constraint.png
│   │   └── task02-cart-demo.png
│   ├── test-run-log.txt
│   └── validation-results.csv
└── README.md
```

## How to Run Locally

Start a local static server from the project root so the browser can fetch `inputs/practice-data.csv`:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`. You can also switch presets from the **Input Dataset Source** dropdown or upload a `.csv`/`.json` file with **Load Local File** (which also works when opening `index.html` directly over `file://`).

### Run Automated Tests

```bash
node --test tests/catalog.test.mjs tests/cart.test.mjs
```

## Assumptions & Limitations

Full notes are in [`docs/assumptions-and-decisions.md`](docs/assumptions-and-decisions.md):

- **Repeating `product_id`s:** `practice-data.csv` reuses `PRODUCT-001` through `PRODUCT-008` across different categories and prices. Cart lines are keyed by `recordIndex` so different variants with the same `product_id` can coexist in the cart.
- **Price units:** `data-dictionary.csv` lists `price` as a fictional practice value with no currency code, so totals are labeled in `practice units`.
- **In-memory simulation:** Cart state resets on page reload or dataset change, and there is no backend persistence, tax/shipping calculation, or checkout submission.

## Validation Results

All 9 automated tests pass (`node --test tests/catalog.test.mjs tests/cart.test.mjs`), and browser verification confirmed live add, remove, quantity limit enforcement, and subtotal calculation.

| Test ID | Case | Expected | Observed | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| `T01` | Normal cart workflow | Add/update/remove/clear and accurate subtotal | 388 subtotal (Record #1 + 2x Record #3); remove -> 294; clear -> 0 | PASS | [test-run-log.txt](validation/test-run-log.txt), [task02-cart-demo.png](validation/screenshots/task02-cart-demo.png) |
| `T02` | Empty / missing input | Empty cart subtotal = 0; null product rejected | 0 lines/subtotal; `MISSING_PRODUCT` returned without mutation | PASS | [test-run-log.txt](validation/test-run-log.txt) |
| `T03` | Constraint violation | Stock 0, `qty > stock`, and invalid qty blocked | Record #5 disabled; qty=5 on Record #1 showed `EXCEEDS_STOCK` keeping qty=1 | PASS | [test-run-log.txt](validation/test-run-log.txt), [task02-cart-constraint.png](validation/screenshots/task02-cart-constraint.png) |

Detailed validation table: [`validation/validation-results.csv`](validation/validation-results.csv)
