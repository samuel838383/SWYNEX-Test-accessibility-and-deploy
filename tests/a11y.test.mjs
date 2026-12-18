import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = process.cwd();
const html = readFileSync(resolve(rootDir, 'index.html'), 'utf8');
const css = readFileSync(resolve(rootDir, 'src/styles.css'), 'utf8');
const appJs = readFileSync(resolve(rootDir, 'src/app.js'), 'utf8');

describe('SWYNEX Task 04 Accessibility & Deployment Hygiene Suite', () => {
  it('T01: Document declares language, viewport meta, single h1, landmarks, and skip-to-main link', () => {
    assert.match(html, /<html\s+lang="en"/);
    assert.match(html, /<meta\s+name="viewport"\s+content="width=device-width,\s*initial-scale=1\.0"\s*\/?>/);
    assert.match(html, /<a\s+href="#main-content"\s+class="skip-link">/);
    assert.match(html, /<main\s+id="main-content"[^>]*tabindex="-1"/);
    assert.match(html, /<header\s+class="site-header">/);
    assert.match(html, /<aside\s+id="cart-panel"/);
    assert.match(html, /<footer\s+class="site-footer">/);

    const h1Matches = html.match(/<h1\b/g) ?? [];
    assert.equal(h1Matches.length, 1);
  });

  it('T02: Every form control has an explicit label association and polite live region exists', () => {
    const controlIds = [
      'dataset-select',
      'latency-select',
      'file-upload',
      'search-input',
      'category-filter',
      'stock-filter',
      'sort-select',
    ];

    for (const id of controlIds) {
      assert.ok(html.includes(`id="${id}"`), `Missing control id="${id}"`);
      assert.ok(
        html.includes(`for="${id}"`),
        `Missing <label for="${id}"> association`,
      );
    }

    assert.match(html, /id="a11y-live-region"[^>]*aria-live="polite"/);
    assert.match(appJs, /Escape/);
    assert.match(appJs, /aria-label=/);
  });

  it('T03: Stylesheet provides visible keyboard focus rings, file-input focus-within, and reduced-motion support', () => {
    assert.match(css, /\.skip-link:focus-visible/);
    assert.match(css, /:focus-visible/);
    assert.match(css, /\.file-label:focus-within/);
    assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  });

  it('T04: Test-only demo labels are present and no secrets or credentials appear in source', () => {
    assert.match(html, /Test-Only/i);
    assert.match(html, /Synthetic/i);

    const combined = `${html}\n${appJs}`;
    assert.doesNotMatch(combined, /(api_key|apikey|secret_key|password\s*=|Bearer\s+[A-Za-z0-9]+)/i);
  });
});
