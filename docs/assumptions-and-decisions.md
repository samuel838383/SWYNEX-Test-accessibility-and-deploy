# Assumptions, Constraints & Decisions (Task 01 + Task 02)

**Project:** Retail Storefront (Simulated) — Catalog & Cart Interactions  
**Data Classification:** Synthetic / Fictional Practice Data Only  
**Supplied Inputs:** `inputs/practice-data.csv`, `inputs/mock-input.json`, `inputs/data-dictionary.csv`, `inputs/validation-template.csv`

---

## 1. Input Schema & Catalog Assumptions (from Task 01 Baseline)

| Field | Type / Format | Meaning / Unit | Validation Constraint |
| --- | --- | --- | --- |
| `product_id` | Non-empty text | Synthetic identifier; preserved verbatim as text | Required, non-empty string |
| `name` | Non-empty text | Product display name (fictional value) | Required, non-empty string |
| `category` | Non-empty text | Product category (`Office`, `Electronics`, `Accessories`, `Home`) | Required, non-empty string |
| `price` | Finite number | Price in fictional practice units | Required, finite number `>= 0` |
| `stock` | Non-negative integer | Available inventory units | Required, integer `>= 0` |

### Key Input Findings Preserved
1. **Repeating `product_id` values in `practice-data.csv`:** `PRODUCT-001` through `PRODUCT-008` each appear 3 times with different `name`, `category`, `price`, and `stock`. Every record is keyed internally by its 1-based input `recordIndex` (`Record #1`–`#24`) rather than deduplicating by `product_id`.
2. **Zero stock is valid in catalog:** `PRODUCT-005` (`Record #5`, `Office`, `price: 151`, `stock: 0`) renders in the catalog as `"Out of stock (0 units)"` and cannot be added to the cart.
3. **No silent replacement of missing/invalid values:** Invalid rows are excluded from both the catalog grid and cart operations and surfaced in the Validation Diagnostics table.

---

## 2. Task 02 Cart Interaction Decisions & Constraints

1. **Cart Item Keying:** Cart line items are keyed by `recordIndex` (not `product_id` alone) so adding `PRODUCT-001` (`Office`, `price: 94`, `stock: 1`) and `PRODUCT-001` (`Electronics`, `price: 407`, `stock: 26`) creates two distinct cart entries instead of overwriting one another.
2. **Add / Remove & Quantity Limits:**
   - **Out-of-stock guard:** Items with `stock === 0` have their **Add to Cart** action disabled in the UI and are rejected by `addToCart()` with `OUT_OF_STOCK`.
   - **Upper quantity bound (`1 <= qty <= stock`):** Attempting to add or set a quantity greater than `product.stock` is blocked with `EXCEEDS_STOCK`, leaving the current cart quantity unchanged and displaying an inline cart constraint alert.
   - **Lower quantity bound & removal:** Setting quantity to `0` or clicking **Remove** removes the line item cleanly. Negative or fractional quantities (`-1`, `1.5`, `NaN`) are rejected with `INVALID_QUANTITY` without modifying cart state.
   - **Dataset switch behavior:** Switching input datasets (`T01`, `T01b`, `T02`, `T03`, or local file upload) clears the active cart so items from a previous dataset cannot linger with mismatched stock/price values.
3. **Subtotal Calculation:**
   - `lineTotal = price * quantity`
   - `subtotal = sum(lineTotal)` across all cart items, displayed in `practice units` (rounded only for display if fractional prices occur in custom inputs, using exact arithmetic in state).
4. **Local Persistence Scope:** Cart state stays in memory during the session (no `localStorage` or backend checkout API) so every test run starts predictably from a clean baseline.

---

## 3. Limitations

1. **Simulated Storefront Only:** No checkout submission, payment processing, taxes, shipping calculation, or server-side inventory reservation.
2. **In-Memory Session State:** Reloading the browser page resets the cart to empty.
3. **Browser `file://` CORS Restriction:** Opening `index.html` directly over `file://` blocks `fetch()` of `inputs/practice-data.csv`; reviewers can either run a local static server (`python -m http.server 8080`) or use the **Load Local File** picker.
4. **Synthetic Practice Data Only:** Prices have no ISO currency symbol in `data-dictionary.csv`, so totals are labeled in `practice units`.
