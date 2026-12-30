import { describe, expect, it } from 'vitest';
import { addLine, countItems, parseCart, removeLine, setQuantity } from './cart-model.ts';

const empty = { lines: [], couponCode: null };

describe('carrinho', () => {
  it('soma a quantidade quando a mesma variação entra de novo', () => {
    const cart = addLine(addLine(empty, 'a', 1), 'a', 2);
    expect(cart.lines).toEqual([{ variantId: 'a', quantity: 3 }]);
  });
  it('mantém a quantidade entre 1 e 20', () => {
    const cart = addLine(empty, 'a', 5);
    expect(countItems(setQuantity(cart, 'a', 0))).toBe(1);
    expect(countItems(setQuantity(cart, 'a', 99))).toBe(20);
  });
  it('remove só a variação escolhida', () => {
    expect(removeLine(addLine(addLine(empty, 'a', 1), 'b', 1), 'a').lines).toEqual([
      { variantId: 'b', quantity: 1 },
    ]);
  });
  it('ignora dados corrompidos do navegador', () => {
    expect(
      parseCart({ lines: [{ variantId: 1 }, { variantId: 'a', quantity: 2 }] }).lines,
    ).toHaveLength(1);
    expect(parseCart('lixo')).toEqual(empty);
  });
});
