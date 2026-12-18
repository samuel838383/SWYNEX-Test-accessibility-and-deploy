# Assumptions, Constraints & Decisions (Task 01 – Task 04)

**Project:** Retail Storefront (Simulated) — Catalog, Cart, Mock API & Accessibility/Deploy  
**Data Classification:** Synthetic / Fictional Practice Data Only (Test-Only Demo)  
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

- Repeating `product_id` values (`PRODUCT-001`–`PRODUCT-008`) are keyed by 1-based `recordIndex` so variants do not collide.
- `stock === 0` (`PRODUCT-005`) is valid in the catalog as `"Out of stock (0 units)"` and blocked from cart addition (`OUT_OF_STOCK`).
- Invalid/missing values are never silently replaced.

---

## 2. Task 02 & Task 03 Decisions (Preserved)

- **Cart:** Keyed by `recordIndex`, enforcing `1 <= qty <= stock`, rejecting negative/fractional/over-stock inputs (`EXCEEDS_STOCK`, `INVALID_QUANTITY`), and calculating subtotals in `practice units`.
- **Mock Product API (`src/api.js`):** Fetches `inputs/mock-input.json` asynchronously with `AbortController` cancellation, simulated latency (`0ms` / `350ms` / `1500ms`), and explicit `loading`, `empty`, `error` (HTTP 503, malformed JSON, network/CORS), and constraint-violation UI states.

---

## 3. Task 04 Accessibility & Test-Only Deployment Decisions

1. **Keyboard Navigation & Focus Management:**
   - Added a **Skip to main content** link (`.skip-link`) visible on `:focus-visible` targeting `#main-content`.
   - Enforced high-contrast `:focus-visible` outlines (`3px solid #1d4ed8`, `2px` offset) across all interactive controls, including buttons, links, stepper controls, and the hidden file input wrapper (`.file-label:focus-within`).
   - Added `Escape` key handling to close the **Data Dictionary** panel and return focus to `#dictionary-toggle`.
   - Added descriptive `aria-label` attributes per product card button (e.g., `Add Sample C (PRODUCT-001, Record 1) to cart`) and a polite `aria-live="polite"` status announcer (`#a11y-live-region`) for cart and filter updates.
2. **Reduced Motion & Contrast:**
   - Added `@media (prefers-reduced-motion: reduce)` to disable CSS transitions, spinner rotation, and skeleton shimmer animations for motion-sensitive users.
3. **Mobile Width Support (`320px` and `390px`):**
   - Verified fluid 1-column layout at narrow mobile widths (`320x568` and `390x844`) with wrapping header pills, stacked cart controls, horizontally scrollable diagnostic tables, and zero page-level horizontal overflow (`scrollWidth <= innerWidth`).
4. **Test-Only Static Deployment (GitHub Pages):**
   - Added `.github/workflows/deploy-pages.yml` so pushing to `main` runs all automated validation suites (`catalog`, `cart`, `api`, `a11y`) as a CI gate before publishing the static test-only demo to GitHub Pages.
   - Kept the announcement banner and footer explicitly labeled **Simulated / Test-Only Demo — Synthetic Practice Data Only** so no user can mistake it for a real e-commerce checkout.

---

## 4. Limitations

1. **Test-Only Static Hosting:** Deployed demo serves static JSON/CSV fixtures over GitHub Pages with no backend server, authentication, or real payment processing.
2. **Automated Accessibility Scope:** `tests/a11y.test.mjs` and browser keyboard/viewport checks verify landmark structure, form labels, `:focus-visible` styles, tab order, live announcements, and overflow; manual assistive-technology testing with NVDA/JAWS/VoiceOver is recommended prior to any production release.
3. **In-Memory Session State:** Cart contents and selected endpoint reset on page reload.
