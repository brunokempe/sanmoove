import { DomainError } from './errors.ts';

/**
 * - `restock`: chegou mercadoria; soma.
 * - `store_sale`: vendeu fora do site (maquininha, balcão); subtrai.
 * - `loss`: defeito, troca ou extravio; subtrai.
 * - `count`: contagem física; o saldo passa a ser o número contado.
 */
export type StockMovementKind = 'restock' | 'store_sale' | 'loss' | 'count';

/** Variação com saldo baixo: aparece no início do painel e no filtro da tela de estoque. */
export const LOW_STOCK_THRESHOLD = 3;

export interface StockItem {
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

export interface StockMovement {
  id: string;
  batchId: string;
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  kind: StockMovementKind;
  /** Diferença aplicada ao saldo: positiva entra, negativa sai. */
  change: number;
  stockAfter: number;
  note: string;
  author: string;
  createdAt: string;
}

export const describeItem = ({ productName, size, color }: StockItem) =>
  `${productName} (${size}, ${color})`;

/** Quanto o saldo muda. Não deixa sair mais peças do que há em estoque. */
export function stockChange(kind: StockMovementKind, quantity: number, item: StockItem): number {
  switch (kind) {
    case 'restock':
      return quantity;
    case 'count':
      return quantity - item.stock;
    case 'store_sale':
    case 'loss':
      if (quantity > item.stock) {
        throw new DomainError(
          'conflict',
          'insufficient_stock',
          `Há só ${item.stock} em estoque de ${describeItem(item)}. Confira a quantidade ou faça uma contagem.`,
        );
      }
      return -quantity;
  }
}
