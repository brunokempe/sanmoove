export const MAX_PER_ITEM = 20;

export interface CartLine {
  variantId: string;
  quantity: number;
}
export interface Cart {
  lines: CartLine[];
  couponCode: string | null;
}

const clamp = (quantity: number) => Math.min(MAX_PER_ITEM, Math.max(1, quantity));

export function addLine(cart: Cart, variantId: string, quantity: number): Cart {
  const existing = cart.lines.find((line) => line.variantId === variantId);
  if (existing) return setQuantity(cart, variantId, existing.quantity + quantity);
  return { ...cart, lines: [...cart.lines, { variantId, quantity: clamp(quantity) }] };
}

export const setQuantity = (cart: Cart, variantId: string, quantity: number): Cart => ({
  ...cart,
  lines: cart.lines.map((line) =>
    line.variantId === variantId ? { ...line, quantity: clamp(quantity) } : line,
  ),
});

export const removeLine = (cart: Cart, variantId: string): Cart => ({
  ...cart,
  lines: cart.lines.filter((line) => line.variantId !== variantId),
});

export const countItems = ({ lines }: Cart) =>
  lines.reduce((total, { quantity }) => total + quantity, 0);

const isLine = (value: unknown): value is CartLine =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as CartLine).variantId === 'string' &&
  Number.isInteger((value as CartLine).quantity);

export function parseCart(stored: unknown): Cart {
  const { lines, couponCode } = (stored ?? {}) as Partial<Cart>;
  return {
    lines: Array.isArray(lines) ? lines.filter(isLine) : [],
    couponCode: typeof couponCode === 'string' ? couponCode : null,
  };
}
