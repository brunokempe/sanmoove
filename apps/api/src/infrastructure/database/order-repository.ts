import type { DatabaseSync } from 'node:sqlite';
import type { OrderRepository } from '../../application/ports/repositories.ts';
import { DomainError } from '../../domain/errors.ts';
import type { Order } from '../../domain/order.ts';
import { isUniqueViolation, runInTransaction } from './connection.ts';

interface OrderRow {
  snapshot: string;
}
const toOrder = (row: unknown): Order => JSON.parse((row as OrderRow).snapshot);
const toOrderOrNull = (row: unknown) => (row ? toOrder(row) : null);

export function makeOrderRepository(db: DatabaseSync): OrderRepository {
  function reserveItem({ variantId, quantity, productName, size, color }: Order['items'][number]) {
    const { changes } = db
      .prepare('UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?')
      .run(quantity, variantId, quantity);
    if (changes === 0) {
      throw new DomainError(
        'conflict',
        'out_of_stock',
        `Não há estoque suficiente de ${productName} (${size}, ${color}).`,
      );
    }
  }

  function redeemCoupon(code: string) {
    const { changes } = db
      .prepare(
        'UPDATE coupons SET used_count = used_count + 1 WHERE code = ? AND (usage_limit IS NULL OR used_count < usage_limit)',
      )
      .run(code);
    if (changes === 0)
      throw new DomainError(
        'conflict',
        'coupon_rejected',
        'Este cupom já atingiu o limite de usos.',
      );
  }

  /** Soma (`1`) ou subtrai (`-1`) as peças e o uso do cupom de um pedido já existente. */
  function moveStock({ items, couponCode }: Order, direction: 1 | -1) {
    const statement = db.prepare('UPDATE variants SET stock = MAX(0, stock + ?) WHERE id = ?');
    items.forEach(({ variantId, quantity }) => statement.run(direction * quantity, variantId));
    if (couponCode) {
      db.prepare('UPDATE coupons SET used_count = MAX(0, used_count - ?) WHERE code = ?').run(
        direction,
        couponCode,
      );
    }
  }

  return {
    async placeReservingStock(order) {
      try {
        runInTransaction(db, () => {
          order.items.forEach(reserveItem);
          if (order.couponCode) redeemCoupon(order.couponCode);
          db.prepare(
            `INSERT INTO orders (id, code, checkout_id, status, total_cents, coupon_code, account_id, payment_expires_at, created_at, snapshot)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).run(
            order.id,
            order.code,
            order.checkoutId,
            order.status,
            order.totalCents,
            order.couponCode,
            order.accountId,
            order.paymentExpiresAt,
            order.createdAt,
            JSON.stringify(order),
          );
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        throw new DomainError(
          'conflict',
          'duplicated_checkout',
          'Seu pedido já está sendo processado. Aguarde um instante.',
        );
      }
    },
    async update(order, expectedStatus, stock) {
      return runInTransaction(db, () => {
        const { changes } = db
          .prepare('UPDATE orders SET status = ?, snapshot = ? WHERE id = ? AND status = ?')
          .run(order.status, JSON.stringify(order), order.id, expectedStatus);
        if (changes > 0 && stock) moveStock(order, stock === 'release' ? 1 : -1);
        return changes > 0;
      });
    },
    async findById(id) {
      return toOrderOrNull(db.prepare('SELECT snapshot FROM orders WHERE id = ?').get(id));
    },
    async findByCode(code) {
      return toOrderOrNull(db.prepare('SELECT snapshot FROM orders WHERE code = ?').get(code));
    },
    async findByCheckoutId(checkoutId) {
      return toOrderOrNull(
        db.prepare('SELECT snapshot FROM orders WHERE checkout_id = ?').get(checkoutId),
      );
    },
    async listByAccount(accountId) {
      return db
        .prepare('SELECT snapshot FROM orders WHERE account_id = ? ORDER BY created_at DESC')
        .all(accountId)
        .map(toOrder);
    },
    async findExpired(now) {
      return db
        .prepare(
          `SELECT snapshot FROM orders WHERE status = 'awaiting_payment' AND payment_expires_at <= ?`,
        )
        .all(now.toISOString())
        .map(toOrder);
    },
    async list({ status, page, pageSize }) {
      const filter = status ?? null;
      const rows = db
        .prepare(
          'SELECT snapshot FROM orders WHERE ?1 IS NULL OR status = ?1 ORDER BY created_at DESC LIMIT ?2 OFFSET ?3',
        )
        .all(filter, pageSize, (page - 1) * pageSize);
      const count = db
        .prepare('SELECT COUNT(*) AS total FROM orders WHERE ?1 IS NULL OR status = ?1')
        .get(filter);
      return { items: rows.map(toOrder), total: (count as { total: number }).total };
    },
    async summary(since) {
      return db
        .prepare(
          `SELECT COUNT(*) FILTER (WHERE status = 'paid') AS toPrepare,
             COUNT(*) FILTER (WHERE status = 'preparing') AS preparing,
             COUNT(*) FILTER (WHERE status = 'awaiting_payment') AS awaitingPayment,
             COALESCE(SUM(total_cents) FILTER (
               WHERE status IN ('paid', 'preparing', 'shipped', 'delivered') AND created_at >= ?), 0) AS paidCents
           FROM orders`,
        )
        .get(since.toISOString()) as {
        toPrepare: number;
        preparing: number;
        awaitingPayment: number;
        paidCents: number;
      };
    },
  };
}
