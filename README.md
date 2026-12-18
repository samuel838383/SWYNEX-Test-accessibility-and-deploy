# SWYNEX Retail Storefront (Simulated) — Task 04: Accessibility & Test-Only Deploy

Simulated retail storefront combining the Task 01 responsive catalog, Task 02 shopping cart interactions, and Task 03 mock product API (`inputs/mock-input.json`), verified for keyboard navigation and narrow mobile widths (`320px` and `390px`), and configured for test-only static deployment via GitHub Pages.

All product records in this repository are synthetic practice data. This is a test-only demo with no real customer records, credentials, API keys, or payment integrations.

## Tools Used

- HTML5, CSS3 (skip link, `:focus-visible` outlines, `prefers-reduced-motion`, CSS Grid/Flexbox)
- Modular ES6+ JavaScript (`src/api.js`, `src/catalog.js`, `src/cart.js`, `src/app.js`)
- Node.js (`node:test` and `node:assert/strict`) for catalog, cart, API, and accessibility checks
- GitHub Actions + GitHub Pages (`.github/workflows/deploy-pages.yml`) for test-gated static deployment

## Accessibility & Mobile Improvements

1. **Keyboard Navigation (`index.html`, `src/styles.css`, `src/app.js`)**:
   - Added a **Skip to main content** link (`.skip-link`) visible on `:focus-visible` targeting `#main-content`.
   - Added `3px solid #1d4ed8` `:focus-visible` outlines across all links, buttons, inputs, selects, and `.file-label:focus-within`.
   - Added `Escape` key support to close the Data Dictionary panel and return focus to `#dictionary-toggle`.
   - Used `aria-disabled="true"` and focus restoration across DOM re-renders so pressing `Enter` on an **Add to Cart** button retains keyboard focus on that control when stock reaches `1/1` instead of dropping focus to `document.body`.
   - Added descriptive `aria-label` attributes per card button and a polite `aria-live="polite"` status region (`#a11y-live-region`) announcing cart updates.
2. **Reduced Motion**:
   - Added `@media (prefers-reduced-motion: reduce)` to disable animations and transitions.
3. **Narrow Mobile Widths (`320px` & `390px`)**:
   - Verified 1-column stacking, wrapping header pills/buttons, and zero horizontal overflow (`scrollWidth <= innerWidth`) at `320x568` and `390x844`.

## Original-to-Output Workflow & Project Structure

- `inputs/` — Unmodified supplied files (`practice-data.csv`, `mock-input.json`, `data-dictionary.csv`, `validation-template.csv`) plus labeled synthetic fixtures (`synthetic-empty.*`, `synthetic-constraint-violation.*`).
- `src/` — `api.js` (mock JSON fetch), `catalog.js` (CSV/JSON parser & validator), `cart.js` (cart limits & subtotal), `app.js` (UI controller & focus/live-region manager), `styles.css`.
- `tests/` — `catalog.test.mjs`, `cart.test.mjs`, `api.test.mjs`, `a11y.test.mjs` (`18` tests total).
- `.github/workflows/deploy-pages.yml` — Runs all 4 test suites first, then deploys the static test-only demo to GitHub Pages.
- `docs/assumptions-and-decisions.md` — Recorded assumptions, design choices, and limitations.
- `validation/` — `validation-results.csv`, `test-run-log.txt`, and `screenshots/`.

## How to Run Locally & Deploy Test-Only Demo

### Local Preview & Tests

```bash
python -m http.server 8080
```

Open `http://localhost:8080` to test keyboard navigation (`Tab`, `Enter`, `Escape`) and responsive/mobile widths. Run all automated checks with:

```bash
node --test tests/catalog.test.mjs tests/cart.test.mjs tests/api.test.mjs tests/a11y.test.mjs
```

### Deploy Test-Only Demo (GitHub Pages)

1. Push the repository to GitHub (`main` branch).
2. In GitHub **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/deploy-pages.yml` automatically runs `node --test` and deploys the static test-only demo to `https://<username>.github.io/<repo-name>/`.

## Assumptions & Limitations

See [`docs/assumptions-and-decisions.md`](docs/assumptions-and-decisions.md):

- **Test-only demo:** Serves static synthetic fixtures with no backend database or checkout submission.
- **Automated + browser verification scope:** Automated structural checks plus live browser keyboard (`Tab`/`Enter`/`Escape`) and mobile (`320px`/`390px`) tests ran cleanly; manual testing with screen readers (NVDA/VoiceOver) is recommended before any production launch.

## Validation Summary

All 18 automated tests pass across 4 suites (`node --test`), and live browser verification confirmed keyboard navigation, focus retention, and `320px`/`390px` mobile widths with zero horizontal overflow.

| Test ID | Case | Expected | Observed | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| `T01` | Keyboard nav, mobile widths & demo | Skip link, Escape close, focus retention, 0 overflow at 320px/390px | All keyboard flows passed; focus stayed on Record #1 (`aria-disabled`); 0 overflow at `320x568` & `390x844` | PASS | [test-run-log.txt](validation/test-run-log.txt), [task04-keyboard-focus.png](validation/screenshots/task04-keyboard-focus.png), [task04-mobile-320.png](validation/screenshots/task04-mobile-320.png) |
| `T02` | Empty / missing input | 0 products, `EMPTY_RECORDS` notice, 0 cart subtotal | Verified `empty-json` (`API: 200 EMPTY`) and empty cart handling | PASS | [test-run-log.txt](validation/test-run-log.txt) |
| `T03` | Constraint violation & API errors | Reject invalid rows/qty without silent defaults; retryable 503 error | `violation-json` flagged 4 rows; `EXCEEDS_STOCK` and `HTTP_503` verified | PASS | [test-run-log.txt](validation/test-run-log.txt), [task03-api-error.png](validation/screenshots/task03-api-error.png) |

Full validation table: [`validation/validation-results.csv`](validation/validation-results.csv)
