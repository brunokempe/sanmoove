import { describe, expect, it } from 'vitest';
import { couponDiscount, couponRejection, type Coupon } from '../src/domain/coupon.ts';
import { isValidCpf } from '../src/domain/cpf.ts';
import { transitionOrder, type Order } from '../src/domain/order.ts';
import { applyShippingRules, localShippingOptions } from '../src/domain/shipping.ts';
import { allowedInstallments, DEFAULT_SETTINGS } from '../src/domain/store-settings.ts';

const NOW = new Date('2026-12-19T12:00:00Z');
const coupon: Coupon = {
  id: '1',
  code: 'VERAO',
  kind: 'percent',
  value: 10,
  minSubtotalCents: 5000,
  usageLimit: 2,
  usedCount: 0,
  expiresAt: '2026-12-31T00:00:00Z',
  active: true,
};

describe('cupom', () => {
  it('vale dentro das condições', () => expect(couponRejection(coupon, 5000, NOW)).toBeNull());
  it.each([
    ['inativo', { active: false }, 5000],
    ['vencido', { expiresAt: '2026-12-19T12:00:00Z' }, 5000],
    ['esgotado', { usedCount: 2 }, 5000],
    ['abaixo do mínimo', {}, 4999],
  ])('é recusado quando %s', (_, changes, subtotal) => {
    expect(couponRejection({ ...coupon, ...changes }, subtotal, NOW)).toBeTypeOf('string');
  });
  it('nunca desconta mais que o subtotal', () => {
    expect(couponDiscount({ ...coupon, kind: 'fixed', value: 9000 }, 5000)).toBe(5000);
  });
});

describe('CPF', () => {
  it.each(['52998224725', '11144477735'])('aceita %s', (cpf) => expect(isValidCpf(cpf)).toBe(true));
  it.each(['52998224724', '11111111111', '123'])('recusa %s', (cpf) =>
    expect(isValidCpf(cpf)).toBe(false),
  );
});

describe('frete', () => {
  const options = [
    {
      kind: 'carrier' as const,
      serviceId: 'sedex',
      carrier: 'Correios',
      label: 'SEDEX',
      priceCents: 4000,
      estimatedDays: 1,
    },
    {
      kind: 'carrier' as const,
      serviceId: 'pac',
      carrier: 'Correios',
      label: 'PAC',
      priceCents: 2000,
      estimatedDays: 5,
    },
  ];
  const settings = { ...DEFAULT_SETTINGS, freeShippingMinCents: 20000, handlingDays: 2 };
  const prices = (subtotal: number) =>
    applyShippingRules(options, subtotal, settings).map(({ priceCents }) => priceCents);

  it('zera só a opção mais barata quando a compra atinge o mínimo', () => {
    expect(prices(20000)).toEqual([0, 4000]);
    expect(prices(19999)).toEqual([2000, 4000]);
  });
  it('soma o prazo de separação', () => {
    expect(applyShippingRules(options, 0, settings)[0]?.estimatedDays).toBe(7);
  });
});

describe('cidade da loja', () => {
  const isLocal = (postalCode: string, changes = {}) =>
    localShippingOptions(postalCode, { ...DEFAULT_SETTINGS, ...changes }) !== null;

  it('oferece entrega e retirada grátis', () => {
    const options = localShippingOptions('13873000', DEFAULT_SETTINGS) ?? [];
    expect(options.map(({ kind, priceCents }) => [kind, priceCents])).toEqual([
      ['local_delivery', 0],
      ['pickup', 0],
    ]);
  });
  it('vale só para os CEPs de São João da Boa Vista', () => {
    expect(['13870000', '13877097', '13879999'].every((code) => isLocal(code))).toBe(true);
    expect(['13869999', '13880000', '09220608'].some((code) => isLocal(code))).toBe(false);
  });
  it('pode ser desligada', () => expect(isLocal('13873000', { localCity: '' })).toBe(false));
});

it('limita as parcelas pelo valor mínimo', () => {
  const settings = { ...DEFAULT_SETTINGS, maxInstallments: 6, minInstallmentCents: 3000 };
  expect([2000, 9000, 90000].map((total) => allowedInstallments(total, settings))).toEqual([
    1, 3, 6,
  ]);
});

it('não deixa um pedido entregue ser cancelado', () => {
  expect(() => transitionOrder({ status: 'delivered' } as Order, 'canceled')).toThrow();
});
