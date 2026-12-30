import { formatCents } from './money.ts';

export interface Coupon {
  id: string;
  code: string;
  kind: 'percent' | 'fixed';
  value: number;
  minSubtotalCents: number;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
}

/** Explica por que o cupom não vale para esta compra, ou `null` se ele vale. */
export function couponRejection(coupon: Coupon, subtotalCents: number, now: Date): string | null {
  if (!coupon.active) return 'Este cupom não está mais ativo.';
  if (coupon.expiresAt && new Date(coupon.expiresAt) <= now) return 'Este cupom venceu.';
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return 'Este cupom já atingiu o limite de usos.';
  }
  if (subtotalCents < coupon.minSubtotalCents) {
    return `Este cupom vale para compras a partir de ${formatCents(coupon.minSubtotalCents)}.`;
  }
  return null;
}

export function couponDiscount(coupon: Coupon, subtotalCents: number): number {
  const discount =
    coupon.kind === 'percent' ? Math.round((subtotalCents * coupon.value) / 100) : coupon.value;
  return Math.min(discount, subtotalCents);
}
