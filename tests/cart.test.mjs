import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { parseCatalogInput } from '../src/catalog.js';
import {
  createCartState,
  addToCart,
  updateCartQuantity,
  removeFromCart,
  clearCart,
  calculateCartTotals,
} from '../src/cart.js';

const rootDir = process.cwd();
const practiceRecords = parseCatalogInput(
  readFileSync(resolve(rootDir, 'inputs/practice-data.csv'), 'utf8'),
  'csv',
).records;

describe('SWYNEX Task 02 Cart Interactions Validation Suite', () => {
  it('T01: Normal input supports add, distinct repeating product_ids, quantity update, remove, clear, and exact subtotal', () => {
    let state = createCartState();
    const rec1 = practiceRecords.find((r) => r.recordIndex === 1); // PRODUCT-001, Office, price 94, stock 1
    const rec3 = practiceRecords.find((r) => r.recordIndex === 3); // PRODUCT-003, Accessories, price 147, stock 18
    const rec9 = practiceRecords.find((r) => r.recordIndex === 9); // PRODUCT-001, Electronics, price 407, stock 26

    let res = addToCart(state, rec3, 2);
    assert.equal(res.ok, true);
    state = res.state;

    // Adding two records that share PRODUCT-001 must keep both distinct lines
    res = addToCart(state, rec1, 1);
    assert.equal(res.ok, true);
    state = res.state;

    res = addToCart(state, rec9, 1);
    assert.equal(res.ok, true);
    state = res.state;

    let totals = calculateCartTotals(state);
    assert.equal(totals.lineCount, 3);
    assert.equal(totals.totalQuantity, 4);
    assert.equal(totals.subtotal, 795); // 2*147 + 94 + 407 = 795

    // Update quantity within stock limit
    res = updateCartQuantity(state, rec3.recordIndex, 3);
    assert.equal(res.ok, true);
    state = res.state;
    totals = calculateCartTotals(state);
    assert.equal(totals.totalQuantity, 5);
    assert.equal(totals.subtotal, 942); // 3*147 + 94 + 407 = 942

    // Remove one line
    res = removeFromCart(state, rec1.recordIndex);
    assert.equal(res.ok, true);
    state = res.state;
    totals = calculateCartTotals(state);
    assert.equal(totals.lineCount, 2);
    assert.equal(totals.subtotal, 848); // 441 + 407

    // Setting quantity to 0 removes the line
    res = updateCartQuantity(state, rec9.recordIndex, 0);
    assert.equal(res.ok, true);
    state = res.state;
    totals = calculateCartTotals(state);
    assert.equal(totals.lineCount, 1);
    assert.equal(totals.subtotal, 441);

    // Clear cart
    state = clearCart().state;
    totals = calculateCartTotals(state);
    assert.equal(totals.lineCount, 0);
    assert.equal(totals.totalQuantity, 0);
    assert.equal(totals.subtotal, 0);
  });

  it('T02: Missing or empty input leaves cart empty and rejects missing product records without mutation', () => {
    const emptyState = createCartState();
    const totals = calculateCartTotals(emptyState);
    assert.equal(totals.lineCount, 0);
    assert.equal(totals.totalQuantity, 0);
    assert.equal(totals.subtotal, 0);

    const missingAdd = addToCart(emptyState, null, 1);
    assert.equal(missingAdd.ok, false);
    assert.equal(missingAdd.error.code, 'MISSING_PRODUCT');
    assert.deepEqual(missingAdd.state, emptyState);

    const emptyDataset = parseCatalogInput(
      readFileSync(resolve(rootDir, 'inputs/synthetic-empty.csv'), 'utf8'),
      'csv',
    );
    assert.equal(emptyDataset.records.length, 0);
  });

  it('T03: Constraint violations (out of stock, exceeds stock, negative/decimal qty, invalid product) are blocked without silent defaults', () => {
    let state = createCartState();
    const outOfStockRec = practiceRecords.find((r) => r.recordIndex === 5); // PRODUCT-005, stock 0
    const limitedStockRec = practiceRecords.find((r) => r.recordIndex === 1); // PRODUCT-001, stock 1

    // Out-of-stock guard
    const oosRes = addToCart(state, outOfStockRec, 1);
    assert.equal(oosRes.ok, false);
    assert.equal(oosRes.error.code, 'OUT_OF_STOCK');
    assert.equal(calculateCartTotals(oosRes.state).lineCount, 0);

    // Exceeds stock on initial add
    const overAddRes = addToCart(state, limitedStockRec, 2);
    assert.equal(overAddRes.ok, false);
    assert.equal(overAddRes.error.code, 'EXCEEDS_STOCK');

    // Valid add of 1, then second add exceeds stock=1
    state = addToCart(state, limitedStockRec, 1).state;
    const secondAddRes = addToCart(state, limitedStockRec, 1);
    assert.equal(secondAddRes.ok, false);
    assert.equal(secondAddRes.error.code, 'EXCEEDS_STOCK');
    assert.equal(secondAddRes.state.items[0].quantity, 1);

    // Explicit update beyond stock is blocked and quantity stays 1
    const overUpdateRes = updateCartQuantity(state, limitedStockRec.recordIndex, 5);
    assert.equal(overUpdateRes.ok, false);
    assert.equal(overUpdateRes.error.code, 'EXCEEDS_STOCK');
    assert.equal(overUpdateRes.state.items[0].quantity, 1);

    // Negative and fractional quantities are blocked
    const negRes = updateCartQuantity(state, limitedStockRec.recordIndex, -1);
    assert.equal(negRes.ok, false);
    assert.equal(negRes.error.code, 'INVALID_QUANTITY');

    const decRes = updateCartQuantity(state, limitedStockRec.recordIndex, 1.5);
    assert.equal(decRes.ok, false);
    assert.equal(decRes.error.code, 'INVALID_QUANTITY');
    assert.equal(calculateCartTotals(state).subtotal, 94);

    // Invalid product missing price/stock is rejected without silent 0 replacement
    const invalidProdRes = addToCart(state, {
      recordIndex: 99,
      product_id: 'SYNTH-BAD',
      name: 'Invalid Price',
      price: -10,
      stock: 2,
    });
    assert.equal(invalidProdRes.ok, false);
    assert.equal(invalidProdRes.error.code, 'INVALID_PRODUCT_CONSTRAINTS');
  });
});
