import type { CartItemDto } from '@sanmoove/contracts';
import { expect, it } from 'vitest';
import { isPurchasable } from './quote-status.ts';

const item = (quantity: number, availableStock: number) =>
  ({ quantity, availableStock }) as CartItemDto;

it('só libera a compra com todas as peças disponíveis', () => {
  expect(isPurchasable({ items: [item(1, 1)], unavailableVariantIds: [] })).toBe(true);
  expect(isPurchasable({ items: [item(2, 1)], unavailableVariantIds: [] })).toBe(false);
  expect(isPurchasable({ items: [item(1, 1)], unavailableVariantIds: ['x'] })).toBe(false);
  expect(isPurchasable({ items: [], unavailableVariantIds: [] })).toBe(false);
});
