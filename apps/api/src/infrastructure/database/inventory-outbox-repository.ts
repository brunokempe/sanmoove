import type { DatabaseSync } from 'node:sqlite';
import type {
  InventoryOutboxRepository,
  OutboxEntry,
} from '../../application/ports/repositories.ts';
import { runInTransaction } from './connection.ts';

interface OutboxRow {
  id: number;
  idempotency_key: string;
  sku: string;
  change: number;
  created_at: string;
  attempts: number;
  failed_reason: string | null;
}

interface PublishableRow {
  id: string;
  name: string;
  price_cents: number;
  sku: string;
  size: string;
  color: string;
  stock: number;
}

const toEntry = (row: OutboxRow): OutboxEntry => ({
  id: row.id,
  idempotencyKey: row.idempotency_key,
  sku: row.sku,
  change: row.change,
  createdAt: row.created_at,
  attempts: row.attempts,
  failedReason: row.failed_reason,
});

export function makeInventoryOutboxRepository(db: DatabaseSync): InventoryOutboxRepository {
  const rows = (sql: string, ...params: (string | number)[]) =>
    (db.prepare(sql).all(...params) as unknown as OutboxRow[]).map(toEntry);

  return {
    async setEnabled(enabled) {
      db.prepare('UPDATE inventory_sync SET enabled = ? WHERE id = 1').run(Number(enabled));
    },
    async pending(limit) {
      return rows(
        'SELECT * FROM inventory_outbox WHERE failed_reason IS NULL ORDER BY id LIMIT ?',
        limit,
      );
    },
    async markSent(id) {
      db.prepare('DELETE FROM inventory_outbox WHERE id = ?').run(id);
    },
    async markAttempt(id) {
      db.prepare('UPDATE inventory_outbox SET attempts = attempts + 1 WHERE id = ?').run(id);
    },
    async markFailed(id, reason) {
      db.prepare(
        'UPDATE inventory_outbox SET attempts = attempts + 1, failed_reason = ? WHERE id = ?',
      ).run(reason, id);
    },
    async applyRemoteStock(stock, now) {
      return runInTransaction(db, () => {
        // Durante a cópia o gatilho da fila fica desligado: o saldo veio do caixa, não volta para lá.
        db.prepare('UPDATE inventory_sync SET pulling = 1 WHERE id = 1').run();
        try {
          const update = db.prepare(
            `UPDATE variants SET stock = ?
             WHERE sku = ? COLLATE NOCASE AND stock <> ?
               AND NOT EXISTS (SELECT 1 FROM inventory_outbox o WHERE o.sku = variants.sku COLLATE NOCASE)`,
          );
          const changed = stock.reduce(
            (total, { sku, stock: quantity }) =>
              total + Number(update.run(Math.max(quantity, 0), sku, quantity).changes),
            0,
          );
          db.prepare('UPDATE inventory_sync SET last_pull_at = ? WHERE id = 1').run(
            now.toISOString(),
          );
          return changed;
        } finally {
          db.prepare('UPDATE inventory_sync SET pulling = 0 WHERE id = 1').run();
        }
      });
    },
    async unpublished(remoteSkus) {
      return runInTransaction(db, () => {
        const known = new Set(remoteSkus.map((sku) => sku.toLowerCase()));
        const { last } = db
          .prepare('SELECT COALESCE(MAX(id), 0) AS last FROM inventory_outbox')
          .get() as { last: number };
        const variants = db
          .prepare(
            `SELECT p.id, p.name, p.price_cents, v.sku, v.size, v.color, v.stock
             FROM variants v JOIN products p ON p.id = v.product_id
             WHERE p.active = 1 AND NOT EXISTS (
               SELECT 1 FROM inventory_outbox o JOIN variants w ON w.sku = o.sku
               WHERE w.product_id = p.id AND o.failed_reason IS NULL)
             ORDER BY p.created_at, p.id, v.position`,
          )
          .all() as unknown as PublishableRow[];
        const products = [...Map.groupBy(variants, ({ id }) => id).values()].flatMap((group) => {
          const missingSkus = group
            .map(({ sku }) => sku)
            .filter((sku) => !known.has(sku.toLowerCase()));
          const [first] = group;
          if (!first || missingSkus.length === 0) return [];
          return {
            name: first.name,
            priceCents: first.price_cents,
            variants: group.map(({ sku, size, color, stock }) => ({ sku, size, color, stock })),
            missingSkus,
          };
        });
        return { products, lastEntryId: last };
      });
    },
    async markPublished(skus, lastEntryId) {
      db.prepare(
        `DELETE FROM inventory_outbox
         WHERE id <= ? AND sku COLLATE NOCASE IN (SELECT value FROM json_each(?))`,
      ).run(lastEntryId, JSON.stringify(skus));
    },
    async status() {
      const state = db
        .prepare('SELECT enabled, last_pull_at FROM inventory_sync WHERE id = 1')
        .get() as { enabled: number; last_pull_at: string | null };
      const { pending } = db
        .prepare('SELECT COUNT(*) AS pending FROM inventory_outbox WHERE failed_reason IS NULL')
        .get() as { pending: number };
      return {
        enabled: state.enabled === 1,
        pendingCount: pending,
        failed: rows(
          'SELECT * FROM inventory_outbox WHERE failed_reason IS NOT NULL ORDER BY id LIMIT 50',
        ),
        lastPullAt: state.last_pull_at,
      };
    },
    async retryFailed() {
      return Number(
        db
          .prepare(
            'UPDATE inventory_outbox SET failed_reason = NULL WHERE failed_reason IS NOT NULL',
          )
          .run().changes,
      );
    },
    async discard(id) {
      return db.prepare('DELETE FROM inventory_outbox WHERE id = ?').run(id).changes > 0;
    },
  };
}
