import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { fetchMockProducts, API_ENDPOINTS } from '../src/api.js';

const rootDir = process.cwd();

function createMockFetchFromDisk() {
  return async (urlPath) => {
    const cleanRel = urlPath.replace(/^\.\//, '');
    const content = readFileSync(resolve(rootDir, cleanRel), 'utf8');
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      async text() {
        return content;
      },
    };
  };
}

describe('SWYNEX Task 03 Mock Product API Validation Suite', () => {
  it('T01: Normal mock fetch (mock-input.json) returns 200 OK and 24 validated product records', async () => {
    const res = await fetchMockProducts({
      endpointKey: 'mock-json',
      delayMs: 0,
      fetchImpl: createMockFetchFromDisk(),
    });

    assert.equal(res.ok, true);
    assert.equal(res.status, 200);
    assert.equal(res.error, null);
    assert.equal(res.parsed.status, 'ok');
    assert.equal(res.parsed.records.length, 24);
    assert.equal(res.parsed.errors.length, 0);
    assert.equal(res.parsed.records[0].product_id, 'PRODUCT-001');
    assert.equal(res.parsed.records[0].price, 94);
  });

  it('T02: Empty mock API payload (synthetic-empty.json) resolves cleanly with empty status and 0 records', async () => {
    const res = await fetchMockProducts({
      endpointKey: 'empty-json',
      delayMs: 0,
      fetchImpl: createMockFetchFromDisk(),
    });

    assert.equal(res.ok, true);
    assert.equal(res.status, 200);
    assert.equal(res.parsed.status, 'empty');
    assert.equal(res.parsed.records.length, 0);
    assert.equal(res.parsed.errors[0].code, 'EMPTY_RECORDS');
  });

  it('T03: Constraint violation payload (synthetic-constraint-violation.json) flags invalid rows without silent replacement', async () => {
    const res = await fetchMockProducts({
      endpointKey: 'violation-json',
      delayMs: 0,
      fetchImpl: createMockFetchFromDisk(),
    });

    assert.equal(res.ok, true);
    assert.equal(res.parsed.status, 'partial');
    assert.equal(res.parsed.records.length, 1);
    assert.equal(res.parsed.records[0].product_id, 'SYNTH-ERR-001');
    assert.equal(res.parsed.errors.length, 4);
    assert.deepEqual(
      res.parsed.errors.map((e) => e.code),
      ['MISSING_VALUE', 'NEGATIVE_PRICE', 'INVALID_STOCK_INTEGER', 'INVALID_PRICE_TYPE'],
    );
  });

  it('T04: Simulated HTTP 503 and malformed JSON endpoints return structured errors without fallback data', async () => {
    const httpErr = await fetchMockProducts({
      endpointKey: 'http-error',
      delayMs: 0,
    });
    assert.equal(httpErr.ok, false);
    assert.equal(httpErr.status, 503);
    assert.equal(httpErr.error.code, 'HTTP_503');
    assert.equal(httpErr.parsed, null);

    const malformed = await fetchMockProducts({
      endpointKey: 'malformed-json',
      delayMs: 0,
    });
    assert.equal(malformed.ok, false);
    assert.equal(malformed.error.code, 'JSON_PARSE_ERROR');
    assert.equal(malformed.parsed.records.length, 0);
  });

  it('T05: Network error and AbortController cancellation are handled cleanly', async () => {
    const netErr = await fetchMockProducts({
      endpointKey: 'mock-json',
      delayMs: 0,
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      },
    });
    assert.equal(netErr.ok, false);
    assert.equal(netErr.status, 0);
    assert.equal(netErr.error.code, 'NETWORK_ERROR');

    const controller = new AbortController();
    const pendingPromise = fetchMockProducts({
      endpointKey: 'mock-json',
      delayMs: 500,
      fetchImpl: createMockFetchFromDisk(),
      signal: controller.signal,
    });
    controller.abort();
    const aborted = await pendingPromise;
    assert.equal(aborted.ok, false);
    assert.equal(aborted.aborted, true);
    assert.equal(aborted.error.code, 'REQUEST_ABORTED');
    assert.ok(API_ENDPOINTS['mock-json']);
  });
});
