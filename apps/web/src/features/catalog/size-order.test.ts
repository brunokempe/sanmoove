import { expect, it } from 'vitest';
import { compareSizes } from './size-order.ts';

it('ordena os tamanhos como em uma arara de loja', () => {
  const shuffled = ['Único', 'G1', 'GG', '10', 'P', 'G2', '6', 'M', 'PP', 'G'];
  expect(shuffled.toSorted(compareSizes)).toEqual([
    '6',
    '10',
    'PP',
    'P',
    'M',
    'G',
    'GG',
    'G1',
    'G2',
    'Único',
  ]);
});
