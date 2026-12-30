import type { DatabaseSync } from 'node:sqlite';
import type { EmailQueue, QueuedEmail } from '../../application/ports/repositories.ts';

/** O que as duas filas de e-mail têm em comum; cada tabela acrescenta a quem o aviso se refere. */
export function makeEmailQueue<Row, Entry extends QueuedEmail>(
  db: DatabaseSync,
  table: 'order_emails' | 'welcome_emails',
  toEntry: (row: Row) => Entry,
): EmailQueue<Entry> {
  return {
    async due(now, limit) {
      const rows = db
        .prepare(
          `SELECT * FROM ${table}
           WHERE sent_at IS NULL AND failed_reason IS NULL
             AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
           ORDER BY id LIMIT ?`,
        )
        .all(now.toISOString(), limit) as unknown as Row[];
      return rows.map(toEntry);
    },
    async markSent(id, now) {
      db.prepare(`UPDATE ${table} SET sent_at = ? WHERE id = ?`).run(now.toISOString(), id);
    },
    async retryLater(id, nextAttemptAt) {
      db.prepare(
        `UPDATE ${table} SET attempts = attempts + 1, next_attempt_at = ? WHERE id = ?`,
      ).run(nextAttemptAt.toISOString(), id);
    },
    async giveUp(id, reason) {
      db.prepare(`UPDATE ${table} SET attempts = attempts + 1, failed_reason = ? WHERE id = ?`).run(
        reason,
        id,
      );
    },
    async discard(id) {
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
    },
  };
}
