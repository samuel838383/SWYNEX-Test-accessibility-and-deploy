/**
 * Pure shopping cart state transitions, stock/quantity limit enforcement,
 * and subtotal calculations. Never mutates input state or silently replaces
 * missing/invalid product fields.
 */

function roundAmount(value) {
  return Math.round(value * 100) / 100;
}

export function createCartState() {
  return { items: [] };
}

export function getCartItem(cartState, recordIndex) {
  const items = cartState?.items ?? [];
  return items.find((item) => item.recordIndex === recordIndex) ?? null;
}

/**
 * Add quantity of a validated product record to the cart.
 * @param {{ items: Array<object> }} cartState
 * @param {object | null | undefined} product
 * @param {number} quantity
 */
export function addToCart(cartState, product, quantity = 1) {
  const safeState = cartState && Array.isArray(cartState.items) ? cartState : createCartState();

  if (!product || typeof product !== 'object') {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'MISSING_PRODUCT',
        message: 'Cannot add to cart: product record is missing.',
      },
    };
  }

  const recordKey = product.recordIndex ?? product.rowNumber;
  if (
    recordKey === undefined ||
    recordKey === null ||
    typeof product.product_id !== 'string' ||
    product.product_id.trim() === '' ||
    typeof product.name !== 'string' ||
    product.name.trim() === '' ||
    !Number.isFinite(product.price) ||
    product.price < 0 ||
    !Number.isInteger(product.stock) ||
    product.stock < 0
  ) {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'INVALID_PRODUCT_CONSTRAINTS',
        message: 'Cannot add product: required fields or numeric constraints are invalid.',
      },
    };
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'INVALID_QUANTITY',
        message: `Quantity to add must be an integer >= 1 (got ${quantity}).`,
      },
    };
  }

  if (product.stock === 0) {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'OUT_OF_STOCK',
        message: `Cannot add ${product.product_id} (Record #${recordKey}): item is out of stock (0 units).`,
      },
    };
  }

  const existing = getCartItem(safeState, recordKey);
  const currentQty = existing ? existing.quantity : 0;
  const nextQty = currentQty + quantity;

  if (nextQty > product.stock) {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'EXCEEDS_STOCK',
        message: `Quantity limit reached for ${product.product_id} (Record #${recordKey}): requested ${nextQty}, available stock is ${product.stock}.`,
      },
    };
  }

  const nextItems = existing
    ? safeState.items.map((item) =>
        item.recordIndex === recordKey ? { ...item, quantity: nextQty } : item,
      )
    : [
        ...safeState.items,
        {
          recordIndex: recordKey,
          product_id: product.product_id,
          name: product.name,
          category: product.category ?? '',
          price: product.price,
          stock: product.stock,
          quantity: nextQty,
        },
      ];

  return {
    ok: true,
    state: { items: nextItems },
    error: null,
  };
}

/**
 * Set an explicit quantity for an item already in the cart.
 * Passing 0 removes the item; negative, non-integer, or > stock values fail with a constraint error.
 * @param {{ items: Array<object> }} cartState
 * @param {number} recordIndex
 * @param {number} newQuantity
 */
export function updateCartQuantity(cartState, recordIndex, newQuantity) {
  const safeState = cartState && Array.isArray(cartState.items) ? cartState : createCartState();
  const existing = getCartItem(safeState, recordIndex);

  if (!existing) {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'CART_ITEM_NOT_FOUND',
        message: `Cart item for Record #${recordIndex} was not found.`,
      },
    };
  }

  if (typeof newQuantity !== 'number' || !Number.isFinite(newQuantity) || !Number.isInteger(newQuantity)) {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'INVALID_QUANTITY',
        message: `Quantity for ${existing.product_id} (Record #${recordIndex}) must be a whole number.`,
      },
    };
  }

  if (newQuantity < 0) {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'INVALID_QUANTITY',
        message: `Quantity for ${existing.product_id} (Record #${recordIndex}) cannot be negative (got ${newQuantity}).`,
      },
    };
  }

  if (newQuantity === 0) {
    return removeFromCart(safeState, recordIndex);
  }

  if (newQuantity > existing.stock) {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'EXCEEDS_STOCK',
        message: `Quantity limit exceeded for ${existing.product_id} (Record #${recordIndex}): max available stock is ${existing.stock}.`,
      },
    };
  }

  return {
    ok: true,
    state: {
      items: safeState.items.map((item) =>
        item.recordIndex === recordIndex ? { ...item, quantity: newQuantity } : item,
      ),
    },
    error: null,
  };
}

/**
 * Remove a line item from the cart by recordIndex.
 * @param {{ items: Array<object> }} cartState
 * @param {number} recordIndex
 */
export function removeFromCart(cartState, recordIndex) {
  const safeState = cartState && Array.isArray(cartState.items) ? cartState : createCartState();
  const exists = safeState.items.some((item) => item.recordIndex === recordIndex);

  if (!exists) {
    return {
      ok: false,
      state: safeState,
      error: {
        code: 'CART_ITEM_NOT_FOUND',
        message: `Cart item for Record #${recordIndex} was not found.`,
      },
    };
  }

  return {
    ok: true,
    state: {
      items: safeState.items.filter((item) => item.recordIndex !== recordIndex),
    },
    error: null,
  };
}

/**
 * Clear all items from the cart.
 */
export function clearCart() {
  return {
    ok: true,
    state: createCartState(),
    error: null,
  };
}

/**
 * Compute per-line totals, total unit count, and subtotal in practice units.
 * @param {{ items: Array<object> }} cartState
 */
export function calculateCartTotals(cartState) {
  const items = cartState?.items ?? [];
  let totalQuantity = 0;
  let rawSubtotal = 0;

  const lines = items.map((item) => {
    const lineTotal = roundAmount(item.price * item.quantity);
    totalQuantity += item.quantity;
    rawSubtotal += lineTotal;
    return {
      ...item,
      lineTotal,
    };
  });

  return {
    lineCount: lines.length,
    totalQuantity,
    subtotal: roundAmount(rawSubtotal),
    lines,
  };
}
