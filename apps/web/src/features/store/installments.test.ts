import { expect, it } from 'vitest';
import { installmentOptions } from './installments.ts';

it('oferece só parcelas acima do valor mínimo', () => {
  const rules = { maxInstallments: 6, minInstallmentCents: 3000 };
  expect(installmentOptions(2000, rules)).toHaveLength(1);
  expect(installmentOptions(10000, rules).at(-1)?.label).toMatch(/^3x de R\$\s33,33 sem juros$/);
  expect(installmentOptions(90000, rules)).toHaveLength(6);
});
