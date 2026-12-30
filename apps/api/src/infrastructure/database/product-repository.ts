import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type {
  Facet,
  ProductDraft,
  ProductFilter,
  ProductRepository,
  VariantWithProduct,
} from '../../application/ports/repositories.ts';
import { DomainError } from '../../domain/errors.ts';
import type { Product, Variant } from '../../domain/product.ts';
import { isUniqueViolation, runInTransaction } from './connection.ts';

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  lines: string;
  audiences: string;
  price_cents: number;
  compare_at_price_cents: number | null;
  images: string;
  weight_grams: number;
  height_cm: number;
  width_cm: number;
  length_cm: number;
  active: number;
  featured: number;
  created_at: string;
}
interface VariantRow {
  id: string;
  product_id: string;
  sku: string;
  size: string;
  color: string;
  color_hex: string;
  stock: number;
}

const toVariant = (row: VariantRow): Variant => ({
  id: row.id,
  sku: row.sku,
  size: row.size,
  color: row.color,
  colorHex: row.color_hex,
  stock: row.stock,
});

const toProduct = (row: ProductRow, variants: Variant[]): Product => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  description: row.description,
  lines: JSON.parse(row.lines),
  audiences: JSON.parse(row.audiences),
  priceCents: row.price_cents,
  compareAtPriceCents: row.compare_at_price_cents,
  images: JSON.parse(row.images),
  weightGrams: row.weight_grams,
  heightCm: row.height_cm,
  widthCm: row.width_cm,
  lengthCm: row.length_cm,
  active: row.active === 1,
  featured: row.featured === 1,
  variants,
  createdAt: row.created_at,
});

/** Busca sem diferença entre maiúsculas, minúsculas e acentos. */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const ORDER_BY: Record<ProductFilter['sort'], string> = {
  relevance: 'p.featured DESC, p.created_at DESC, p.id',
  newest: 'p.created_at DESC, p.id',
  'price-asc': 'p.price_cents, p.id',
  'price-desc': 'p.price_cents DESC, p.id',
};

interface Where {
  sql: string;
  params: SQLInputValue[];
}

const joinConditions = (conditions: [string, ...SQLInputValue[]][]): Where => ({
  sql: conditions.map(([sql]) => `(${sql})`).join(' AND ') || '1',
  params: conditions.flatMap(([, ...params]) => params),
});

const IN_JSON = 'IN (SELECT value FROM json_each(?))';

/** Contexto da listagem (busca, linha, ofertas): é sobre ele que as opções de filtro são contadas. */
function contextWhere(filter: ProductFilter): Where {
  const conditions: [string, ...SQLInputValue[]][] = [];
  if (!filter.includeInactive) conditions.push(['p.active = 1']);
  if (filter.line)
    conditions.push(['EXISTS (SELECT 1 FROM json_each(p.lines) WHERE value = ?)', filter.line]);
  if (filter.onSale) conditions.push(['p.compare_at_price_cents IS NOT NULL']);
  if (filter.featured) conditions.push(['p.featured = 1']);
  for (const term of normalize(filter.search ?? '')
    .split(/\s+/)
    .filter(Boolean)) {
    conditions.push(['instr(p.search_text, ?) > 0', term]);
  }
  return joinConditions(conditions);
}

function refinementWhere(filter: ProductFilter): Where {
  const conditions: [string, ...SQLInputValue[]][] = [];
  if (filter.audience?.length) {
    conditions.push([
      `EXISTS (SELECT 1 FROM json_each(p.audiences) a WHERE a.value ${IN_JSON})`,
      JSON.stringify(filter.audience),
    ]);
  }
  if (filter.size?.length || filter.color?.length) {
    const sizes = filter.size?.length ? JSON.stringify(filter.size) : null;
    const colors = filter.color?.length ? JSON.stringify(filter.color) : null;
    conditions.push([
      `EXISTS (SELECT 1 FROM variants v WHERE v.product_id = p.id AND v.stock > 0
        ${sizes ? `AND v.size ${IN_JSON}` : ''} ${colors ? `AND v.color ${IN_JSON}` : ''})`,
      ...[sizes, colors].filter((value) => value !== null),
    ]);
  }
  if (filter.minPriceCents !== undefined)
    conditions.push(['p.price_cents >= ?', filter.minPriceCents]);
  if (filter.maxPriceCents !== undefined)
    conditions.push(['p.price_cents <= ?', filter.maxPriceCents]);
  return joinConditions(conditions);
}

export function makeProductRepository(db: DatabaseSync): ProductRepository {
  const all = <Row>(sql: string, ...params: SQLInputValue[]) =>
    db.prepare(sql).all(...params) as Row[];
  const get = <Row>(sql: string, ...params: SQLInputValue[]) =>
    db.prepare(sql).get(...params) as Row | undefined;

  function hydrate(rows: ProductRow[]): Product[] {
    const variants = all<VariantRow>(
      `SELECT * FROM variants WHERE product_id ${IN_JSON} ORDER BY position`,
      JSON.stringify(rows.map(({ id }) => id)),
    );
    const byProduct = Map.groupBy(variants, (variant) => variant.product_id);
    return rows.map((row) => toProduct(row, (byProduct.get(row.id) ?? []).map(toVariant)));
  }

  function findOne(column: 'id' | 'slug', value: string): Product | null {
    const row = get<ProductRow>(`SELECT * FROM products WHERE ${column} = ?`, value);
    return row ? (hydrate([row])[0] ?? null) : null;
  }

  function pairVariants(rows: VariantRow[]): VariantWithProduct[] {
    const productIds = JSON.stringify(rows.map((row) => row.product_id));
    const products = hydrate(
      all<ProductRow>(`SELECT * FROM products WHERE id ${IN_JSON}`, productIds),
    );
    const byId = new Map(products.map((product) => [product.id, product]));
    return rows.flatMap((row) => {
      const product = byId.get(row.product_id);
      return product ? [{ product, variant: toVariant(row) }] : [];
    });
  }

  function findFacets(context: Where) {
    const variantFacet = <Row>(column: string, extra = '') =>
      all<Row>(
        `SELECT v.${column} AS value, COUNT(DISTINCT p.id) AS count ${extra}
         FROM products p JOIN variants v ON v.product_id = p.id AND v.stock > 0
         WHERE ${context.sql} GROUP BY v.${column} ORDER BY MIN(v.position), v.${column}`,
        ...context.params,
      );
    return {
      sizes: variantFacet<Facet>('size'),
      colors: variantFacet<Facet & { hex: string }>('color', ', MIN(v.color_hex) AS hex'),
      audiences: all<Facet>(
        `SELECT a.value AS value, COUNT(*) AS count FROM products p, json_each(p.audiences) a
         WHERE ${context.sql} GROUP BY a.value ORDER BY a.value`,
        ...context.params,
      ),
    };
  }

  function writeProduct(product: ProductDraft) {
    const searchText = normalize(
      [product.name, product.lines, product.audiences, product.variants.map(({ color }) => color)]
        .flat(2)
        .join(' '),
    );
    db.prepare(
      `INSERT INTO products (id, slug, name, description, lines, audiences, price_cents, compare_at_price_cents,
         images, weight_grams, height_cm, width_cm, length_cm, active, featured, search_text, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET slug = excluded.slug, name = excluded.name,
         description = excluded.description, lines = excluded.lines, audiences = excluded.audiences,
         price_cents = excluded.price_cents, compare_at_price_cents = excluded.compare_at_price_cents,
         images = excluded.images, weight_grams = excluded.weight_grams, height_cm = excluded.height_cm,
         width_cm = excluded.width_cm, length_cm = excluded.length_cm, active = excluded.active,
         featured = excluded.featured, search_text = excluded.search_text`,
    ).run(
      product.id,
      product.slug,
      product.name,
      product.description,
      JSON.stringify(product.lines),
      JSON.stringify(product.audiences),
      product.priceCents,
      product.compareAtPriceCents,
      JSON.stringify(product.images),
      product.weightGrams,
      product.heightCm,
      product.widthCm,
      product.lengthCm,
      Number(product.active),
      Number(product.featured),
      searchText,
      product.createdAt,
    );
  }

  function writeVariants({ id: productId, variants }: ProductDraft) {
    db.prepare(`DELETE FROM variants WHERE product_id = ? AND id NOT ${IN_JSON}`).run(
      productId,
      JSON.stringify(variants.map(({ id }) => id)),
    );
    const upsert = db.prepare(
      `INSERT INTO variants (id, product_id, position, sku, size, color, color_hex, stock)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET position = excluded.position, sku = excluded.sku, size = excluded.size,
         color = excluded.color, color_hex = excluded.color_hex, stock = MAX(0, stock + ?)`,
    );
    variants.forEach((variant, position) => {
      const stockChange = variant.stock - (variant.loadedStock ?? variant.stock);
      upsert.run(
        variant.id,
        productId,
        position,
        variant.sku,
        variant.size,
        variant.color,
        variant.colorHex,
        variant.stock,
        stockChange,
      );
    });
  }

  return {
    async search(filter) {
      const context = contextWhere(filter);
      const refinement = refinementWhere(filter);
      const where = `${context.sql} AND ${refinement.sql}`;
      const params = [...context.params, ...refinement.params];
      const rows = all<ProductRow>(
        `SELECT p.* FROM products p WHERE ${where} ORDER BY ${ORDER_BY[filter.sort]} LIMIT ? OFFSET ?`,
        ...params,
        filter.pageSize,
        (filter.page - 1) * filter.pageSize,
      );
      const count = get<{ total: number }>(
        `SELECT COUNT(*) AS total FROM products p WHERE ${where}`,
        ...params,
      );
      return { items: hydrate(rows), total: count?.total ?? 0, facets: findFacets(context) };
    },
    async findById(id) {
      return findOne('id', id);
    },
    async findBySlug(slug) {
      return findOne('slug', slug);
    },
    async findVariants(variantIds) {
      return pairVariants(
        all(`SELECT * FROM variants WHERE id ${IN_JSON}`, JSON.stringify(variantIds)),
      );
    },
    async findLowStock(threshold) {
      return pairVariants(
        all(
          `SELECT v.* FROM variants v JOIN products p ON p.id = v.product_id
           WHERE p.active = 1 AND v.stock <= ? ORDER BY v.stock, p.name LIMIT 20`,
          threshold,
        ),
      );
    },
    async save(product) {
      try {
        runInTransaction(db, () => {
          writeProduct(product);
          writeVariants(product);
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        throw error.message.includes('variants.sku')
          ? new DomainError('conflict', 'sku_exists', 'Um dos SKUs já pertence a outra peça.')
          : new DomainError('conflict', 'slug_exists', 'Já existe uma peça com esse endereço.');
      }
    },
    async delete(id) {
      return db.prepare('DELETE FROM products WHERE id = ?').run(id).changes > 0;
    },
  };
}
