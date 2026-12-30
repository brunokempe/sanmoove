import type { Coupon } from '../../domain/coupon.ts';
import { DomainError, notFound } from '../../domain/errors.ts';
import type { TokenGenerator } from '../ports/gateways.ts';
import type { CouponRepository } from '../ports/repositories.ts';

export type CouponCommand = Omit<Coupon, 'id' | 'usedCount'>;

export function makeCouponService({
  coupons,
  tokens,
}: {
  coupons: CouponRepository;
  tokens: TokenGenerator;
}) {
  async function assertCodeIsFree(code: string, ownId?: string) {
    const existing = await coupons.findByCode(code);
    if (existing && existing.id !== ownId) {
      throw new DomainError('conflict', 'coupon_exists', 'Já existe um cupom com esse código.');
    }
  }

  return {
    list: () => coupons.list(),
    async create(command: CouponCommand): Promise<Coupon> {
      await assertCodeIsFree(command.code);
      const coupon = { ...command, id: tokens.id(), usedCount: 0 };
      await coupons.save(coupon);
      return coupon;
    },
    async update(id: string, command: CouponCommand): Promise<Coupon> {
      const current = await coupons.findById(id);
      if (!current) throw notFound('Cupom');
      await assertCodeIsFree(command.code, id);
      const coupon = { ...current, ...command };
      await coupons.save(coupon);
      return coupon;
    },
    async delete(id: string) {
      if (!(await coupons.delete(id))) throw notFound('Cupom');
    },
  };
}

export type CouponService = ReturnType<typeof makeCouponService>;
