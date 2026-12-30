import type { DatabaseSync } from 'node:sqlite';
import type { CouponRepository } from '../../application/ports/repositories.ts';
import type { Coupon } from '../../domain/coupon.ts';

interface CouponRow {
  id: string;
  code: string;
  kind: Coupon['kind'];
  value: number;
  min_subtotal_cents: number;
  usage_limit: number | null;
  used_count: number;
  expires_at: string | null;
  active: number;
}

const toCoupon = (value: unknown): Coupon => {
  const row = value as CouponRow;
  return {
    id: row.id,
    code: row.code,
    kind: row.kind,
    value: row.value,
    minSubtotalCents: row.min_subtotal_cents,
    usageLimit: row.usage_limit,
    usedCount: row.used_count,
    expiresAt: row.expires_at,
    active: row.active === 1,
  };
};

export function makeCouponRepository(db: DatabaseSync): CouponRepository {
  const findOne = (column: 'id' | 'code', value: string) => {
    const row = db.prepare(`SELECT * FROM coupons WHERE ${column} = ?`).get(value);
    return row ? toCoupon(row) : null;
  };
  return {
    async list() {
      return db.prepare('SELECT * FROM coupons ORDER BY active DESC, code').all().map(toCoupon);
    },
    async findById(id) {
      return findOne('id', id);
    },
    async findByCode(code) {
      return findOne('code', code);
    },
    async save(coupon) {
      // `used_count` fica fora da atualização: só os pedidos mudam esse número.
      db.prepare(
        `INSERT INTO coupons (id, code, kind, value, min_subtotal_cents, usage_limit, used_count, expires_at, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET code = excluded.code, kind = excluded.kind, value = excluded.value,
           min_subtotal_cents = excluded.min_subtotal_cents, usage_limit = excluded.usage_limit,
           expires_at = excluded.expires_at, active = excluded.active`,
      ).run(
        coupon.id,
        coupon.code,
        coupon.kind,
        coupon.value,
        coupon.minSubtotalCents,
        coupon.usageLimit,
        coupon.usedCount,
        coupon.expiresAt,
        Number(coupon.active),
      );
    },
    async delete(id) {
      return db.prepare('DELETE FROM coupons WHERE id = ?').run(id).changes > 0;
    },
  };
}
