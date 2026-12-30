import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { StockFilter, StockRepository } from '../../application/ports/repositories.ts';
import { notFound } from '../../domain/errors.ts';
import type { StockItem, StockMovement, StockMovementKind } from '../../domain/stock.ts';
import { runInTransaction } from './connection.ts';

interface StockRow {
  variant_id: string;
  product_id: string;
  product_name: string;
  active: number;
  images: string;
  sku: string;
  size: string;
  color: string;
  color_hex: string;
  stock: number;
}
interface MovementRow {
  id: string;
  batch_id: string;
  variant_id: string;
  product_id: string;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  kind: string;
  change: number;
  stock_after: number;
  note: string;
  author: string;
  created_at: string;
}

const STOCK_SELECT = `SELECT v.id AS variant_id, p.id AS product_id, p.name AS product_name, p.active,
  p.images, v.sku, v.size, v.color, v.color_hex, v.stock
  FROM variants v JOIN products p ON p.id = v.product_id`;

const toItem = (row: StockRow): StockItem => ({
  variantId: row.variant_id,
  productId: row.product_id,
  productName: row.product_name,
  productActive: row.active === 1,
  imageUrl: (JSON.parse(row.images) as { url: string }[])[0]?.url ?? null,
  sku: row.sku,
  size: row.size,
  color: row.color,
  colorHex: row.color_hex,
  stock: row.stock,
});

const toMovement = (row: MovementRow): StockMovement => ({
  id: row.id,
  batchId: row.batch_id,
  variantId: row.variant_id,
  productId: row.product_id,
  productName: row.product_name,
  sku: row.sku,
  size: row.size,
  color: row.color,
  kind: row.kind as StockMovementKind,
  change: row.change,
  stockAfter: row.stock_after,
  note: row.note,
  author: row.author,
  createdAt: row.created_at,
});

/** O mesmo critério da busca de peças: sem diferença de maiúsculas e acentos. */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

function stockWhere({ search, lowOnly, lowStockThreshold }: StockFilter) {
  const conditions: string[] = [];
  const params: SQLInputValue[] = [];
  for (const term of normalize(search ?? '')
    .split(/\s+/)
    .filter(Boolean)) {
    conditions.push('(instr(p.search_text, ?) > 0 OR instr(lower(v.sku), ?) > 0)');
    params.push(term, term);
  }
  if (lowOnly) {
    conditions.push('v.stock <= ?');
    params.push(lowStockThreshold);
  }
  return { sql: conditions.join(' AND ') || '1', params };
}

export function makeStockRepository(db: DatabaseSync): StockRepository {
  const all = <Row>(sql: string, ...params: SQLInputValue[]) =>
    db.prepare(sql).all(...params) as Row[];
  const count = (sql: string, ...params: SQLInputValue[]) =>
    (db.prepare(sql).get(...params) as { total: number }).total;

  return {
    async list(filter) {
      const where = stockWhere(filter);
      const rows = all<StockRow>(
        `${STOCK_SELECT} WHERE ${where.sql}
         ORDER BY p.name COLLATE NOCASE, p.id, v.position LIMIT ? OFFSET ?`,
        ...where.params,
        filter.pageSize,
        (filter.page - 1) * filter.pageSize,
      );
      const total = count(
        `SELECT COUNT(*) AS total FROM variants v JOIN products p ON p.id = v.product_id
         WHERE ${where.sql}`,
        ...where.params,
      );
      return { items: rows.map(toItem), total };
    },

    async apply(batch, change) {
      const read = db.prepare(`${STOCK_SELECT} WHERE v.id = ?`);
      const update = db.prepare('UPDATE variants SET stock = ? WHERE id = ?');
      const insert = db.prepare(
        `INSERT INTO stock_movements (id, batch_id, variant_id, product_id, product_name, sku, size,
           color, kind, change, stock_after, note, author, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      return runInTransaction(db, () =>
        batch.items.map(({ movementId, variantId, quantity }) => {
          const row = read.get(variantId) as StockRow | undefined;
          if (!row) throw notFound('Variação');
          const item = toItem(row);
          const difference = change(item, quantity);
          const movement: StockMovement = {
            id: movementId,
            batchId: batch.id,
            variantId,
            productId: item.productId,
            productName: item.productName,
            sku: item.sku,
            size: item.size,
            color: item.color,
            kind: batch.kind,
            change: difference,
            stockAfter: item.stock + difference,
            note: batch.note,
            author: batch.author,
            createdAt: batch.createdAt,
          };
          update.run(movement.stockAfter, variantId);
          insert.run(
            movement.id,
            movement.batchId,
            movement.variantId,
            movement.productId,
            movement.productName,
            movement.sku,
            movement.size,
            movement.color,
            movement.kind,
            movement.change,
            movement.stockAfter,
            movement.note,
            movement.author,
            movement.createdAt,
          );
          return movement;
        }),
      );
    },

    async listMovements({ variantId, page, pageSize }) {
      const where = variantId ? 'WHERE variant_id = ?' : '';
      const params = variantId ? [variantId] : [];
      const rows = all<MovementRow>(
        `SELECT * FROM stock_movements ${where}
         ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`,
        ...params,
        pageSize,
        (page - 1) * pageSize,
      );
      const total = count(`SELECT COUNT(*) AS total FROM stock_movements ${where}`, ...params);
      return { items: rows.map(toMovement), total };
    },
  };
}
