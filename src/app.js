import {
  parseCatalogInput,
  filterAndSortRecords,
  computeSummary,
} from './catalog.js';
import {
  createCartState,
  getCartItem,
  addToCart,
  updateCartQuantity,
  removeFromCart,
  clearCart,
  calculateCartTotals,
} from './cart.js';
import { API_ENDPOINTS, fetchMockProducts } from './api.js';

const CATEGORY_META = {
  Office: {
    accentClass: 'cat-office',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></svg>`,
  },
  Electronics: {
    accentClass: 'cat-electronics',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`,
  },
  Accessories: {
    accentClass: 'cat-accessories',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  },
  Home: {
    accentClass: 'cat-home',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  },
};

const DEFAULT_META = {
  accentClass: 'cat-default',
  icon: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>`,
};

let activeAbortController = null;

const state = {
  activeEndpointKey: 'mock-json',
  activeSourceLabel: 'GET /api/products',
  activeSourceTag: 'Mock API JSON',
  requestState: 'loading', // 'loading' | 'ready' | 'empty' | 'error'
  apiMeta: {
    status: 0,
    statusText: '',
    latencyMs: 0,
    error: null,
  },
  parsedResult: {
    status: 'empty',
    records: [],
    errors: [],
    totalInputRows: 0,
    duplicateProductIds: [],
  },
  filters: {
    search: '',
    category: 'all',
    stockFilter: 'all',
    sortBy: 'input-order',
  },
  cart: createCartState(),
  cartError: null,
};

const els = {
  datasetSelect: document.getElementById('dataset-select'),
  latencySelect: document.getElementById('latency-select'),
  refetchApiBtn: document.getElementById('refetch-api-btn'),
  fileUpload: document.getElementById('file-upload'),
  searchInput: document.getElementById('search-input'),
  categoryFilter: document.getElementById('category-filter'),
  stockFilter: document.getElementById('stock-filter'),
  sortSelect: document.getElementById('sort-select'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  apiStatusBadge: document.getElementById('api-status-badge'),
  sourcePill: document.getElementById('active-source-pill'),
  headerCartCount: document.getElementById('header-cart-count'),
  headerCartSubtotal: document.getElementById('header-cart-subtotal'),
  kpiValid: document.getElementById('kpi-valid'),
  kpiStock: document.getElementById('kpi-stock'),
  kpiCategories: document.getElementById('kpi-categories'),
  kpiErrors: document.getElementById('kpi-errors'),
  validationSection: document.getElementById('validation-section'),
  catalogGrid: document.getElementById('catalog-grid'),
  emptyState: document.getElementById('empty-state'),
  resultCountText: document.getElementById('result-count-text'),
  dictionaryToggle: document.getElementById('dictionary-toggle'),
  dictionaryPanel: document.getElementById('dictionary-panel'),
  cartItemSummary: document.getElementById('cart-item-summary'),
  clearCartBtn: document.getElementById('clear-cart-btn'),
  cartAlert: document.getElementById('cart-alert'),
  cartItems: document.getElementById('cart-items'),
  cartLineCount: document.getElementById('cart-line-count'),
  cartTotalQty: document.getElementById('cart-total-qty'),
  cartSubtotal: document.getElementById('cart-subtotal'),
  liveRegion: document.getElementById('a11y-live-region'),
};

function announce(message) {
  if (!els.liveRegion) return;
  els.liveRegion.textContent = message;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStockBadge(stock) {
  if (stock === 0) {
    return { label: 'Out of stock (0 units)', className: 'badge-out' };
  }
  if (stock <= 5) {
    return { label: `Low stock (${stock} ${stock === 1 ? 'unit' : 'units'})`, className: 'badge-low' };
  }
  return { label: `In stock (${stock} units)`, className: 'badge-in' };
}

function populateCategoryOptions(categories) {
  const prev = state.filters.category;
  els.categoryFilter.innerHTML = '<option value="all">All categories</option>';
  for (const cat of categories) {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    els.categoryFilter.appendChild(opt);
  }
  if (categories.includes(prev)) {
    els.categoryFilter.value = prev;
  } else {
    state.filters.category = 'all';
    els.categoryFilter.value = 'all';
  }
}

function renderApiStatusBadge() {
  const badge = els.apiStatusBadge;
  badge.className = 'api-status-badge';

  if (state.requestState === 'loading') {
    badge.classList.add('api-loading');
    badge.textContent = 'API: LOADING...';
    return;
  }

  if (state.requestState === 'error') {
    badge.classList.add('api-error');
    const code = state.apiMeta.status ? `HTTP ${state.apiMeta.status}` : state.apiMeta.error?.code ?? 'ERROR';
    badge.textContent = `API: ERROR (${code})`;
    return;
  }

  if (state.requestState === 'empty') {
    badge.classList.add('api-empty');
    badge.textContent = `API: ${state.apiMeta.status || 200} EMPTY (${state.apiMeta.latencyMs}ms)`;
    return;
  }

  badge.classList.add('api-ok');
  badge.textContent = `API: ${state.apiMeta.status || 200} OK (${state.apiMeta.latencyMs}ms)`;
}

function renderValidationPanel() {
  if (state.requestState === 'loading') {
    els.validationSection.innerHTML = `
      <div class="diag-banner diag-loading" role="status">
        <div class="diag-header">
          <div class="diag-title-row">
            <span class="loading-spinner" aria-hidden="true"></span>
            <strong>Fetching product catalog from <code>${escapeHtml(state.activeSourceLabel)}</code>...</strong>
          </div>
          <span class="diag-code">LOADING</span>
        </div>
        <p>Waiting for mock API JSON payload before validating records and rendering product cards.</p>
      </div>
    `;
    return;
  }

  if (state.requestState === 'error') {
    const err = state.apiMeta.error ?? { code: 'API_ERROR', message: 'Request failed.' };
    els.validationSection.innerHTML = `
      <div class="diag-banner diag-error" role="alert">
        <div class="diag-header">
          <strong>Mock Product API Request Failed</strong>
          <span class="diag-code">${escapeHtml(err.code)}</span>
        </div>
        <p>${escapeHtml(err.message)}</p>
      </div>
    `;
    return;
  }

  const { status, errors, totalInputRows, records, duplicateProductIds } = state.parsedResult;

  if (status === 'ok') {
    const dupNote =
      duplicateProductIds.length > 0
        ? ` Note: ${duplicateProductIds.length} repeating <code>product_id</code> values (${escapeHtml(
            duplicateProductIds.join(', '),
          )}) are preserved as distinct catalog records keyed by input row.`
        : '';

    els.validationSection.innerHTML = `
      <div class="diag-banner diag-ok" role="status">
        <div class="diag-header">
          <strong>API Payload Validated: ${records.length} of ${totalInputRows} records valid</strong>
          <span class="diag-code">0 VIOLATIONS</span>
        </div>
        <p>All required fields (<code>product_id</code>, <code>name</code>, <code>category</code>, <code>price</code>, <code>stock</code>) satisfy documented constraints.${dupNote}</p>
      </div>
    `;
    return;
  }

  const bannerClass = status === 'empty' ? 'diag-warn' : 'diag-error';
  const title =
    status === 'empty'
      ? 'Empty API Response / Missing Records'
      : `Constraint / Schema Violations Detected (${errors.length} issue${errors.length === 1 ? '' : 's'})`;

  const rowsHtml = errors
    .map(
      (err) => `
      <tr>
        <td>${err.rowNumber === 0 ? '—' : `Row ${err.rowNumber}`}</td>
        <td><code>${escapeHtml(err.field)}</code></td>
        <td><code>${escapeHtml(err.code)}</code></td>
        <td><code>${err.rawValue === '' ? '(empty)' : escapeHtml(err.rawValue)}</code></td>
        <td>${escapeHtml(err.message)}</td>
      </tr>
    `,
    )
    .join('');

  els.validationSection.innerHTML = `
    <div class="diag-banner ${bannerClass}" role="alert">
      <div class="diag-header">
        <strong>${title}</strong>
        <span class="diag-code">${records.length} VALID / ${errors.length} FLAGGED</span>
      </div>
      <p>Invalid or missing values are <strong>never silently replaced</strong>. Flagged rows are excluded from product cards and cart actions.</p>
      <div class="diag-table-wrap">
        <table class="diag-table">
          <thead>
            <tr>
              <th>Location</th>
              <th>Field</th>
              <th>Rule Code</th>
              <th>Raw Value</th>
              <th>Diagnostic Detail</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderLoadingSkeletons() {
  els.emptyState.hidden = true;
  els.catalogGrid.setAttribute('aria-busy', 'true');
  els.catalogGrid.innerHTML = Array.from({ length: 6 })
    .map(
      () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton-block skeleton-media"></div>
        <div class="skeleton-body">
          <div class="skeleton-block skeleton-line-sm"></div>
          <div class="skeleton-block skeleton-line-md"></div>
          <div class="skeleton-block skeleton-line-lg"></div>
          <div class="skeleton-block skeleton-btn"></div>
        </div>
      </div>
    `,
    )
    .join('');
}

function renderCatalogCards(visibleRecords) {
  if (state.requestState === 'loading') {
    renderLoadingSkeletons();
    return;
  }

  els.catalogGrid.removeAttribute('aria-busy');

  if (state.requestState === 'error') {
    const err = state.apiMeta.error ?? { code: 'API_ERROR', message: 'Failed to load catalog.' };
    els.catalogGrid.innerHTML = '';
    els.emptyState.hidden = false;
    els.emptyState.innerHTML = `
      <div class="empty-card error-card">
        <h3>Unable to Load Mock Product API (${escapeHtml(err.code)})</h3>
        <p>${escapeHtml(err.message)}</p>
        <button type="button" class="btn-primary btn-inline" id="retry-api-btn">Retry API Fetch</button>
      </div>
    `;
    const retryBtn = document.getElementById('retry-api-btn');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => loadApiEndpoint(state.activeEndpointKey));
    }
    return;
  }

  if (visibleRecords.length === 0) {
    els.catalogGrid.innerHTML = '';
    els.emptyState.hidden = false;

    const isSourceEmpty = state.parsedResult.records.length === 0;
    els.emptyState.innerHTML = isSourceEmpty
      ? `
        <div class="empty-card">
          <h3>No Valid Product Records Returned</h3>
          <p>The API endpoint returned 0 valid product records. Switch back to <code>GET /api/products</code> or upload a local JSON/CSV file.</p>
          <button type="button" class="btn-secondary" id="load-default-api-btn">Load Default Mock API</button>
        </div>
      `
      : `
        <div class="empty-card">
          <h3>No Products Match Your Active Filters</h3>
          <p>Try clearing your search query or resetting the category/stock filters.</p>
          <button type="button" class="btn-secondary" id="inline-reset-btn">Reset Filters</button>
        </div>
      `;

    const inlineReset = document.getElementById('inline-reset-btn');
    if (inlineReset) {
      inlineReset.addEventListener('click', resetFilters);
    }
    const loadDefaultBtn = document.getElementById('load-default-api-btn');
    if (loadDefaultBtn) {
      loadDefaultBtn.addEventListener('click', () => loadApiEndpoint('mock-json'));
    }
    return;
  }

  els.emptyState.hidden = true;
  els.catalogGrid.innerHTML = visibleRecords
    .map((item) => {
      const meta = CATEGORY_META[item.category] ?? DEFAULT_META;
      const stockInfo = getStockBadge(item.stock);
      const inCart = getCartItem(state.cart, item.recordIndex);
      const inCartQty = inCart ? inCart.quantity : 0;

      let buttonLabel = 'Add to Cart';
      let buttonAria = `Add ${item.name} (${item.product_id}, Record ${item.recordIndex}) to cart`;
      let buttonDisabled = false;
      if (item.stock === 0) {
        buttonLabel = 'Out of Stock';
        buttonAria = `${item.name} (${item.product_id}, Record ${item.recordIndex}) is out of stock`;
        buttonDisabled = true;
      } else if (inCartQty >= item.stock) {
        buttonLabel = `Max Stock in Cart (${inCartQty}/${item.stock})`;
        buttonAria = `Maximum stock reached for ${item.name} (${item.product_id}, Record ${item.recordIndex})`;
        buttonDisabled = true;
      } else if (inCartQty > 0) {
        buttonLabel = `Add +1 (${inCartQty} in cart)`;
        buttonAria = `Add one more ${item.name} (${item.product_id}, Record ${item.recordIndex}) to cart, currently ${inCartQty}`;
      }

      return `
        <article class="product-card" data-row="${item.rowNumber}" data-record="${item.recordIndex}" data-product-id="${escapeHtml(item.product_id)}">
          <div class="card-media ${meta.accentClass}">
            <div class="card-media-top">
              <span class="category-chip">${escapeHtml(item.category)}</span>
              <span class="row-chip" title="Input record number">Record #${item.recordIndex}</span>
            </div>
            <div class="card-icon-wrap">
              ${meta.icon}
            </div>
          </div>
          <div class="card-body">
            <div class="card-id-row">
              <span class="product-id-tag">${escapeHtml(item.product_id)}</span>
              <span class="synthetic-tag">Synthetic</span>
            </div>
            <h3 class="product-name">${escapeHtml(item.name)}</h3>
            <div class="price-row">
              <span class="price-value">${escapeHtml(item.price)}</span>
              <span class="price-unit">practice units</span>
            </div>
            <div class="card-footer">
              <span class="stock-badge ${stockInfo.className}">${escapeHtml(stockInfo.label)}</span>
              <button
                type="button"
                class="btn-primary btn-add-cart"
                data-record-index="${item.recordIndex}"
                aria-label="${escapeHtml(buttonAria)}"
                ${buttonDisabled ? 'aria-disabled="true"' : ''}
              >
                ${escapeHtml(buttonLabel)}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderCartPanel() {
  const totals = calculateCartTotals(state.cart);

  els.headerCartCount.textContent = String(totals.totalQuantity);
  els.headerCartSubtotal.textContent = String(totals.subtotal);
  els.cartItemSummary.textContent = `${totals.lineCount} line${totals.lineCount === 1 ? '' : 's'} \u2022 ${totals.totalQuantity} unit${totals.totalQuantity === 1 ? '' : 's'}`;
  els.cartLineCount.textContent = String(totals.lineCount);
  els.cartTotalQty.textContent = String(totals.totalQuantity);
  els.cartSubtotal.textContent = `${totals.subtotal} practice units`;
  els.clearCartBtn.disabled = totals.lineCount === 0;

  if (state.cartError) {
    els.cartAlert.hidden = false;
    els.cartAlert.innerHTML = `
      <div class="cart-alert-top">
        <strong>Constraint: <code>${escapeHtml(state.cartError.code)}</code></strong>
        <button type="button" class="cart-alert-dismiss" id="dismiss-cart-alert" aria-label="Dismiss cart alert">&times;</button>
      </div>
      <span>${escapeHtml(state.cartError.message)}</span>
    `;
  } else {
    els.cartAlert.hidden = true;
    els.cartAlert.innerHTML = '';
  }

  if (totals.lines.length === 0) {
    els.cartItems.innerHTML = `
      <div class="cart-empty">
        Your cart is empty. Add an in-stock item from the catalog to calculate subtotals.
      </div>
    `;
    return;
  }

  els.cartItems.innerHTML = totals.lines
    .map(
      (line) => `
      <div class="cart-item" data-cart-record="${line.recordIndex}">
        <div class="cart-item-top">
          <div>
            <h3 class="cart-item-title">${escapeHtml(line.name)}</h3>
            <div class="cart-item-meta">
              ${escapeHtml(line.product_id)} &bull; Record #${line.recordIndex} &bull; ${escapeHtml(line.price)} units ea &bull; Max ${line.stock}
            </div>
          </div>
          <button
            type="button"
            class="btn-remove"
            data-action="remove"
            data-record-index="${line.recordIndex}"
          >
            Remove
          </button>
        </div>

        <div class="cart-item-controls">
          <div class="qty-stepper">
            <button
              type="button"
              class="qty-btn"
              data-action="dec"
              data-record-index="${line.recordIndex}"
              aria-label="Decrease quantity for ${escapeHtml(line.product_id)} Record ${line.recordIndex}"
            >
              &minus;
            </button>
            <input
              type="number"
              class="qty-input"
              value="${line.quantity}"
              min="0"
              max="${line.stock}"
              step="1"
              data-record-index="${line.recordIndex}"
              aria-label="Quantity for ${escapeHtml(line.product_id)} Record ${line.recordIndex}"
            />
            <button
              type="button"
              class="qty-btn"
              data-action="inc"
              data-record-index="${line.recordIndex}"
              aria-label="Increase quantity for ${escapeHtml(line.product_id)} Record ${line.recordIndex}"
              ${line.quantity >= line.stock ? 'disabled' : ''}
            >
              +
            </button>
          </div>
          <span class="cart-line-total">Line: ${escapeHtml(line.lineTotal)}</span>
        </div>
      </div>
    `,
    )
    .join('');
}

function captureFocusTarget() {
  const active = document.activeElement;
  if (!active || !(active instanceof HTMLElement)) return null;

  if (active.classList.contains('btn-add-cart') && active.dataset.recordIndex) {
    return { type: 'add-cart', recordIndex: active.dataset.recordIndex };
  }
  if (active.classList.contains('qty-btn') && active.dataset.recordIndex && active.dataset.action) {
    return {
      type: 'cart-action',
      action: active.dataset.action,
      recordIndex: active.dataset.recordIndex,
    };
  }
  if (active.classList.contains('qty-input') && active.dataset.recordIndex) {
    return { type: 'qty-input', recordIndex: active.dataset.recordIndex };
  }
  if (active.classList.contains('btn-remove') && active.dataset.recordIndex) {
    return { type: 'cart-remove', recordIndex: active.dataset.recordIndex };
  }
  return null;
}

function restoreFocusTarget(target) {
  if (!target) return;

  if (target.type === 'add-cart') {
    const el = els.catalogGrid.querySelector(
      `.btn-add-cart[data-record-index="${target.recordIndex}"]`,
    );
    if (el) el.focus({ preventScroll: true });
    return;
  }

  if (target.type === 'cart-action') {
    const el = els.cartItems.querySelector(
      `[data-action="${target.action}"][data-record-index="${target.recordIndex}"]`,
    );
    if (el && !el.disabled) {
      el.focus({ preventScroll: true });
    } else {
      const fallback = els.cartItems.querySelector(
        `.qty-input[data-record-index="${target.recordIndex}"]`,
      );
      if (fallback) fallback.focus({ preventScroll: true });
    }
    return;
  }

  if (target.type === 'qty-input') {
    const el = els.cartItems.querySelector(`.qty-input[data-record-index="${target.recordIndex}"]`);
    if (el) el.focus({ preventScroll: true });
    return;
  }

  if (target.type === 'cart-remove') {
    const nextRemove = els.cartItems.querySelector('.btn-remove');
    if (nextRemove) {
      nextRemove.focus({ preventScroll: true });
    } else {
      document.getElementById('main-content')?.focus({ preventScroll: true });
    }
  }
}

function render() {
  const focusTarget = captureFocusTarget();
  const { parsedResult, filters } = state;
  const summary = computeSummary(parsedResult.records, parsedResult.errors);
  const visibleRecords =
    state.requestState === 'ready' ? filterAndSortRecords(parsedResult.records, filters) : [];

  els.sourcePill.textContent = `${state.activeSourceLabel} (${state.activeSourceTag})`;
  renderApiStatusBadge();

  els.kpiValid.textContent = state.requestState === 'loading' ? '...' : String(summary.validCount);
  els.kpiStock.textContent = state.requestState === 'loading' ? '...' : String(summary.totalStock);
  els.kpiCategories.textContent =
    state.requestState === 'loading' ? '...' : String(summary.categoryCount);
  const issueCount =
    state.requestState === 'error' ? Math.max(1, summary.errorCount) : summary.errorCount;
  els.kpiErrors.textContent = state.requestState === 'loading' ? '...' : String(issueCount);

  if (state.requestState === 'loading') {
    els.resultCountText.textContent = 'Fetching products...';
  } else if (state.requestState === 'error') {
    els.resultCountText.textContent = 'API error — 0 records loaded';
  } else {
    els.resultCountText.textContent = `Showing ${visibleRecords.length} of ${parsedResult.records.length} valid record${parsedResult.records.length === 1 ? '' : 's'}`;
  }

  renderValidationPanel();
  renderCatalogCards(visibleRecords);
  renderCartPanel();
  restoreFocusTarget(focusTarget);
}

function handleCartResult(result, successNote = '') {
  state.cart = result.state;
  state.cartError = result.ok ? null : result.error;
  render();
  if (result.ok && successNote) {
    const totals = calculateCartTotals(state.cart);
    announce(`${successNote} Cart subtotal is ${totals.subtotal} practice units.`);
  } else if (!result.ok && result.error) {
    announce(`Cart constraint: ${result.error.message}`);
  }
}

function applyLocalFileResult(rawText, format, label) {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }

  const parsed = parseCatalogInput(rawText, format);
  state.activeSourceLabel = label;
  state.activeSourceTag = 'Local File';
  state.parsedResult = parsed;
  state.cart = createCartState();
  state.cartError = null;
  state.apiMeta = {
    status: 200,
    statusText: 'Local File',
    latencyMs: 0,
    error: parsed.status === 'error' && parsed.records.length === 0 ? parsed.errors[0] : null,
  };

  if (parsed.status === 'empty') {
    state.requestState = 'empty';
  } else if (parsed.status === 'error' && parsed.records.length === 0) {
    state.requestState = 'error';
  } else {
    state.requestState = 'ready';
  }

  const summary = computeSummary(parsed.records, parsed.errors);
  populateCategoryOptions(summary.categories);
  render();
}

async function loadApiEndpoint(endpointKey) {
  const endpoint = API_ENDPOINTS[endpointKey];
  if (!endpoint) return;

  if (els.datasetSelect.value !== endpointKey) {
    els.datasetSelect.value = endpointKey;
  }

  if (activeAbortController) {
    activeAbortController.abort();
  }
  activeAbortController = new AbortController();
  const currentController = activeAbortController;

  state.activeEndpointKey = endpointKey;
  state.activeSourceLabel = endpoint.shortLabel;
  state.activeSourceTag = endpoint.tag;
  state.requestState = 'loading';
  state.apiMeta = { status: 0, statusText: 'Loading', latencyMs: 0, error: null };
  state.parsedResult = {
    status: 'empty',
    records: [],
    errors: [],
    totalInputRows: 0,
    duplicateProductIds: [],
  };
  state.cart = createCartState();
  state.cartError = null;
  populateCategoryOptions([]);
  render();

  const delayMs = Number(els.latencySelect.value) || 0;
  const response = await fetchMockProducts({
    endpointKey,
    delayMs,
    signal: currentController.signal,
    isFileProtocol: window.location.protocol === 'file:',
  });

  if (response.aborted || currentController !== activeAbortController) {
    return;
  }

  state.apiMeta = {
    status: response.status,
    statusText: response.statusText,
    latencyMs: response.latencyMs,
    error: response.error,
  };

  if (!response.ok) {
    state.requestState = 'error';
    state.parsedResult = response.parsed ?? {
      status: 'error',
      records: [],
      errors: [],
      totalInputRows: 0,
      duplicateProductIds: [],
    };
    populateCategoryOptions([]);
    render();
    return;
  }

  state.parsedResult = response.parsed;
  state.requestState = response.parsed.status === 'empty' ? 'empty' : 'ready';
  const summary = computeSummary(response.parsed.records, response.parsed.errors);
  populateCategoryOptions(summary.categories);
  render();
}

function resetFilters() {
  state.filters = {
    search: '',
    category: 'all',
    stockFilter: 'all',
    sortBy: 'input-order',
  };
  els.searchInput.value = '';
  els.categoryFilter.value = 'all';
  els.stockFilter.value = 'all';
  els.sortSelect.value = 'input-order';
  render();
}

function bindEvents() {
  els.datasetSelect.addEventListener('change', (e) => {
    loadApiEndpoint(e.target.value);
  });

  els.refetchApiBtn.addEventListener('click', () => {
    loadApiEndpoint(els.datasetSelect.value);
  });

  els.fileUpload.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const format = file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv';
    const reader = new FileReader();
    reader.onload = () => {
      applyLocalFileResult(String(reader.result ?? ''), format, file.name);
    };
    reader.onerror = () => {
      state.requestState = 'error';
      state.apiMeta = {
        status: 0,
        statusText: 'Read Error',
        latencyMs: 0,
        error: { code: 'FILE_READ_ERROR', message: `Could not read local file "${file.name}".` },
      };
      render();
    };
    reader.readAsText(file);
  });

  els.searchInput.addEventListener('input', (e) => {
    state.filters.search = e.target.value;
    render();
  });

  els.categoryFilter.addEventListener('change', (e) => {
    state.filters.category = e.target.value;
    render();
  });

  els.stockFilter.addEventListener('change', (e) => {
    state.filters.stockFilter = e.target.value;
    render();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.filters.sortBy = e.target.value;
    render();
  });

  els.resetFiltersBtn.addEventListener('click', resetFilters);

  els.dictionaryToggle.addEventListener('click', () => {
    const isHidden = els.dictionaryPanel.hidden;
    els.dictionaryPanel.hidden = !isHidden;
    els.dictionaryToggle.setAttribute('aria-expanded', String(isHidden));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.dictionaryPanel.hidden) {
      els.dictionaryPanel.hidden = true;
      els.dictionaryToggle.setAttribute('aria-expanded', 'false');
      els.dictionaryToggle.focus();
    }
  });

  els.catalogGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-add-cart');
    if (!btn) return;
    const recordIndex = Number(btn.dataset.recordIndex);
    const product = state.parsedResult.records.find((r) => r.recordIndex === recordIndex);
    handleCartResult(
      addToCart(state.cart, product, 1),
      product ? `Added ${product.product_id} Record ${product.recordIndex} to cart.` : '',
    );
  });

  els.clearCartBtn.addEventListener('click', () => {
    handleCartResult(clearCart(), 'Cleared cart.');
  });

  els.cartAlert.addEventListener('click', (e) => {
    if (e.target.closest('#dismiss-cart-alert')) {
      state.cartError = null;
      renderCartPanel();
    }
  });

  els.cartItems.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const recordIndex = Number(btn.dataset.recordIndex);
    const existing = getCartItem(state.cart, recordIndex);
    if (!existing) return;

    if (action === 'remove') {
      handleCartResult(
        removeFromCart(state.cart, recordIndex),
        `Removed ${existing.product_id} Record ${recordIndex} from cart.`,
      );
    } else if (action === 'inc') {
      handleCartResult(
        updateCartQuantity(state.cart, recordIndex, existing.quantity + 1),
        `Updated ${existing.product_id} Record ${recordIndex} quantity to ${existing.quantity + 1}.`,
      );
    } else if (action === 'dec') {
      handleCartResult(
        updateCartQuantity(state.cart, recordIndex, existing.quantity - 1),
        `Updated ${existing.product_id} Record ${recordIndex} quantity to ${existing.quantity - 1}.`,
      );
    }
  });

  els.cartItems.addEventListener('change', (e) => {
    const input = e.target.closest('.qty-input');
    if (!input) return;
    const recordIndex = Number(input.dataset.recordIndex);
    const rawVal = input.value.trim();
    const parsedQty = rawVal === '' ? NaN : Number(rawVal);
    handleCartResult(
      updateCartQuantity(state.cart, recordIndex, parsedQty),
      `Updated Record ${recordIndex} quantity to ${parsedQty}.`,
    );
  });
}

bindEvents();
const params = new URLSearchParams(window.location.search);
const requestedDelay = params.get('delay');
if (requestedDelay !== null && ['0', '350', '1500'].includes(requestedDelay)) {
  els.latencySelect.value = requestedDelay;
}
const initialEndpoint = params.get('dataset');
loadApiEndpoint(API_ENDPOINTS[initialEndpoint] ? initialEndpoint : 'mock-json');
