import { LOW_STOCK_THRESHOLD, stockChange, type StockMovementKind } from '../../domain/stock.ts';
import type { Clock, TokenGenerator } from '../ports/gateways.ts';
import type { MovementFilter, StockFilter, StockRepository } from '../ports/repositories.ts';

export interface StockCommand {
  kind: StockMovementKind;
  note: string;
  items: { variantId: string; quantity: number }[];
}

interface Dependencies {
  stock: StockRepository;
  tokens: TokenGenerator;
  clock: Clock;
}

/** Ajustes de estoque feitos à mão: mercadoria nova, vendas fora do site, perdas e contagens. */
export function makeStockService({ stock, tokens, clock }: Dependencies) {
  return {
    list: (filter: Omit<StockFilter, 'lowStockThreshold'>) =>
      stock.list({ ...filter, lowStockThreshold: LOW_STOCK_THRESHOLD }),
    history: (filter: MovementFilter) => stock.listMovements(filter),
    /** Grava todas as linhas ou nenhuma; `author` é o e-mail de quem está no painel. */
    register: ({ kind, note, items }: StockCommand, author: string) =>
      stock.apply(
        {
          id: tokens.id(),
          kind,
          note,
          author,
          createdAt: clock().toISOString(),
          items: items.map((item) => ({ ...item, movementId: tokens.id() })),
        },
        (item, quantity) => stockChange(kind, quantity, item),
      ),
  };
}

export type StockService = ReturnType<typeof makeStockService>;
