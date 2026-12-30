import type { DatabaseSync } from 'node:sqlite';
import type { OrderEmail, OrderEmailRepository } from '../../application/ports/repositories.ts';
import { makeEmailQueue } from './email-queue.ts';

interface OrderEmailRow {
  id: number;
  order_id: string;
  kind: OrderEmail['kind'];
  attempts: number;
  sent_at: string | null;
  failed_reason: string | null;
}

const toOrderEmail = (row: OrderEmailRow): OrderEmail => ({
  id: row.id,
  orderId: row.order_id,
  kind: row.kind,
  attempts: row.attempts,
  sentAt: row.sent_at,
  failedReason: row.failed_reason,
});

export function makeOrderEmailRepository(db: DatabaseSync): OrderEmailRepository {
  return {
    ...makeEmailQueue(db, 'order_emails', toOrderEmail),
    async listByOrder(orderId) {
      const rows = db
        .prepare('SELECT * FROM order_emails WHERE order_id = ? ORDER BY id')
        .all(orderId) as unknown as OrderEmailRow[];
      return rows.map(toOrderEmail);
    },
  };
}
