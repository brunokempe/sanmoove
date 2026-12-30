import { z } from 'zod';

export const STOCK_MOVEMENT_KINDS = ['restock', 'store_sale', 'loss', 'count'] as const;
export type StockMovementKind = (typeof STOCK_MOVEMENT_KINDS)[number];

export const STOCK_MOVEMENT_LABELS: Record<StockMovementKind, string> = {
  restock: 'Entrada de mercadoria',
  store_sale: 'Venda na loja física',
  loss: 'Perda ou defeito',
  count: 'Contagem',
};

const page = z.coerce.number().int().min(1).default(1);

export const stockMovementInput = z
  .object({
    kind: z.enum(STOCK_MOVEMENT_KINDS),
    note: z.string().trim().max(200, 'Use até 200 caracteres').default(''),
    items: z
      .array(
        z.object({
          variantId: z.uuid(),
          quantity: z.number().int().min(0).max(99_999, 'Quantidade alta demais'),
        }),
      )
      .min(1, 'Informe a quantidade de ao menos uma peça')
      .max(100, 'Registre até 100 variações por vez'),
  })
  .superRefine(({ kind, items }, context) => {
    if (new Set(items.map(({ variantId }) => variantId)).size !== items.length) {
      context.addIssue({ code: 'custom', path: ['items'], message: 'Há variações repetidas.' });
    }
    // Na contagem, zero é um resultado válido; nas outras, não haveria o que registrar.
    if (kind !== 'count' && items.some(({ quantity }) => quantity === 0)) {
      context.addIssue({
        code: 'custom',
        path: ['items'],
        message: 'Informe ao menos 1 peça em cada linha.',
      });
    }
  });
export type StockMovementInput = z.input<typeof stockMovementInput>;

export const stockQuery = z.object({
  search: z.string().trim().max(80).optional(),
  lowOnly: z.stringbool().optional(),
  page,
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});

export const stockMovementQuery = z.object({
  variantId: z.uuid().optional(),
  page,
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export interface StockItemDto {
  variantId: string;
  productId: string;
  productName: string;
  productActive: boolean;
  imageUrl: string | null;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
}

export interface StockMovementDto {
  id: string;
  batchId: string;
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  kind: StockMovementKind;
  /** Positivo entrou, negativo saiu. */
  change: number;
  stockAfter: number;
  note: string;
  author: string;
  createdAt: string;
}

/** Ligação com o caixa da loja física (Balcão). */
export interface InventorySyncDto {
  enabled: boolean;
  /** Mudanças do site ainda não enviadas ao caixa. */
  pendingCount: number;
  /** Recusadas pelo caixa: precisam de conferência. */
  failed: {
    id: number;
    sku: string;
    change: number;
    createdAt: string;
    failedReason: string | null;
  }[];
  /** Peças novas do site que o caixa não aceitou cadastrar. */
  rejectedProducts: { name: string; reason: string }[];
  lastPullAt: string | null;
}
