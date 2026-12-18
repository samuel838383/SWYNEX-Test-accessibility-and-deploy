import { parseCatalogInput } from './catalog.js';

export const API_ENDPOINTS = Object.freeze({
  'mock-json': {
    id: 'mock-json',
    method: 'GET',
    route: '/api/products',
    label: 'T01: GET /api/products (mock-input.json — 24 records)',
    shortLabel: 'GET /api/products',
    path: './inputs/mock-input.json',
    format: 'json',
    tag: 'Mock API JSON',
    mode: 'fetch',
  },
  'empty-json': {
    id: 'empty-json',
    method: 'GET',
    route: '/api/products?empty=true',
    label: 'T02: GET /api/products?empty=true (synthetic-empty.json)',
    shortLabel: 'GET /api/products?empty=true',
    path: './inputs/synthetic-empty.json',
    format: 'json',
    tag: 'Synthetic Fixture',
    mode: 'fetch',
  },
  'violation-json': {
    id: 'violation-json',
    method: 'GET',
    route: '/api/products?invalid=true',
    label: 'T03: GET /api/products?invalid=true (synthetic-constraint-violation.json)',
    shortLabel: 'GET /api/products?invalid=true',
    path: './inputs/synthetic-constraint-violation.json',
    format: 'json',
    tag: 'Synthetic Fixture',
    mode: 'fetch',
  },
  'http-error': {
    id: 'http-error',
    method: 'GET',
    route: '/api/products?fail=503',
    label: 'T03b: GET /api/products?fail=503 (Simulated HTTP 503 error)',
    shortLabel: 'GET /api/products?fail=503',
    path: null,
    format: 'json',
    tag: 'Simulated Error',
    mode: 'simulated-http-error',
    simulatedStatus: 503,
    simulatedStatusText: 'Service Unavailable',
  },
  'malformed-json': {
    id: 'malformed-json',
    method: 'GET',
    route: '/api/products?corrupt=true',
    label: 'T03c: GET /api/products?corrupt=true (Simulated malformed JSON)',
    shortLabel: 'GET /api/products?corrupt=true',
    path: null,
    format: 'json',
    tag: 'Simulated Error',
    mode: 'simulated-malformed-json',
  },
  'practice-csv': {
    id: 'practice-csv',
    method: 'GET',
    route: '/inputs/practice-data.csv',
    label: 'Baseline CSV: practice-data.csv (24 records)',
    shortLabel: 'practice-data.csv',
    path: './inputs/practice-data.csv',
    format: 'csv',
    tag: 'Supplied CSV',
    mode: 'fetch',
  },
});

function createAbortError() {
  const err = new Error('The API request was aborted.');
  err.name = 'AbortError';
  return err;
}

export function waitWithAbort(delayMs, signal) {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }
  if (!delayMs || delayMs <= 0) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, delayMs);

    function onAbort() {
      clearTimeout(timer);
      cleanup();
      reject(createAbortError());
    }

    function cleanup() {
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
    }

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

/**
 * Fetch and validate product records through the simulated mock product API.
 * Supports configurable latency, AbortSignal cancellation, and dependency-injected fetch.
 */
export async function fetchMockProducts({
  endpointKey = 'mock-json',
  delayMs = 350,
  fetchImpl = globalThis.fetch,
  signal,
  isFileProtocol = false,
} = {}) {
  const endpoint = API_ENDPOINTS[endpointKey];
  if (!endpoint) {
    return {
      ok: false,
      aborted: false,
      status: 404,
      statusText: 'Not Found',
      endpoint: null,
      latencyMs: 0,
      parsed: null,
      error: {
        code: 'UNKNOWN_ENDPOINT',
        message: `Unknown mock API endpoint key "${endpointKey}".`,
      },
    };
  }

  const startedAt = Date.now();

  try {
    await waitWithAbort(delayMs, signal);

    if (endpoint.mode === 'simulated-http-error') {
      return {
        ok: false,
        aborted: false,
        status: endpoint.simulatedStatus,
        statusText: endpoint.simulatedStatusText,
        endpoint,
        latencyMs: Date.now() - startedAt,
        parsed: null,
        error: {
          code: `HTTP_${endpoint.simulatedStatus}`,
          message: `Mock API responded with HTTP ${endpoint.simulatedStatus} ${endpoint.simulatedStatusText}. Retry or switch endpoints.`,
        },
      };
    }

    if (endpoint.mode === 'simulated-malformed-json') {
      const malformedRaw = '[{"product_id": "PRODUCT-001", "name": "Broken"';
      const parsed = parseCatalogInput(malformedRaw, 'json');
      return {
        ok: false,
        aborted: false,
        status: 200,
        statusText: 'OK (Malformed Payload)',
        endpoint,
        latencyMs: Date.now() - startedAt,
        parsed,
        error: parsed.errors[0] ?? {
          code: 'JSON_PARSE_ERROR',
          message: 'Received malformed JSON payload from mock API.',
        },
      };
    }

    if (typeof fetchImpl !== 'function') {
      throw new Error('Fetch API is unavailable in this environment.');
    }

    const response = await fetchImpl(endpoint.path, { cache: 'no-store', signal });
    if (!response.ok) {
      return {
        ok: false,
        aborted: false,
        status: response.status,
        statusText: response.statusText || 'HTTP Error',
        endpoint,
        latencyMs: Date.now() - startedAt,
        parsed: null,
        error: {
          code: `HTTP_${response.status}`,
          message: `Request to ${endpoint.path} failed with HTTP ${response.status}${
            response.statusText ? ` (${response.statusText})` : ''
          }.`,
        },
      };
    }

    const rawText = await response.text();
    const parsed = parseCatalogInput(rawText, endpoint.format);

    if (parsed.status === 'error' && parsed.records.length === 0) {
      return {
        ok: false,
        aborted: false,
        status: response.status,
        statusText: response.statusText || 'Invalid Payload',
        endpoint,
        latencyMs: Date.now() - startedAt,
        parsed,
        error: parsed.errors[0] ?? {
          code: 'INVALID_API_PAYLOAD',
          message: 'Mock API returned an unprocessable payload.',
        },
      };
    }

    return {
      ok: true,
      aborted: false,
      status: response.status || 200,
      statusText: response.statusText || 'OK',
      endpoint,
      latencyMs: Date.now() - startedAt,
      parsed,
      error: null,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      return {
        ok: false,
        aborted: true,
        status: 0,
        statusText: 'Aborted',
        endpoint,
        latencyMs: Date.now() - startedAt,
        parsed: null,
        error: {
          code: 'REQUEST_ABORTED',
          message: 'Request superseded by a newer API call.',
        },
      };
    }

    return {
      ok: false,
      aborted: false,
      status: 0,
      statusText: 'Network Error',
      endpoint,
      latencyMs: Date.now() - startedAt,
      parsed: null,
      error: {
        code: isFileProtocol ? 'BROWSER_CORS_BLOCK' : 'NETWORK_ERROR',
        message: isFileProtocol
          ? 'Opened over file:// where browser security blocks fetch() of local JSON/CSV files. Start a local server (python -m http.server 8080) or use "Load Local File".'
          : `Network failure while fetching ${endpoint.path}: ${err?.message ?? 'Unknown error'}`,
      },
    };
  }
}
