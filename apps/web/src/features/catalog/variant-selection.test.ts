import { expect, it } from 'vitest';
import { findVariant, initialSelection, sizeOptions } from './variant-selection.ts';

const variant = (color: string, size: string, stock: number) => ({
  id: `${color}-${size}`,
  sku: '',
  colorHex: '#000000',
  color,
  size,
  stock,
});
const variants = [variant('Preto', 'P', 0), variant('Azul', 'P', 2), variant('Azul', 'M', 0)];

it('abre na primeira cor disponível', () => {
  expect(initialSelection(variants)).toEqual({ color: 'Azul', size: null });
  expect(initialSelection([variant('Rosa', 'Único', 1)]).size).toBe('Único');
});

it('desabilita os tamanhos esgotados da cor escolhida', () => {
  expect(sizeOptions(variants, 'Azul').map(({ disabled }) => disabled)).toEqual([false, true]);
  expect(findVariant(variants, { color: 'Azul', size: 'M' })).toBeNull();
});
