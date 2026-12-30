import { DomainError, notFound } from '../../domain/errors.ts';
import { transitionOrder, type Order } from '../../domain/order.ts';
import { LOW_STOCK_THRESHOLD } from '../../domain/stock.ts';
import type { Clock, TokenGenerator } from '../ports/gateways.ts';
import type { OrderFilter, OrderRepository, ProductRepository } from '../ports/repositories.ts';

export type OrderTransition =
  { status: 'shipped'; trackingCode: string } | { status: 'preparing' | 'delivered' | 'canceled' };

const THIRTY_DAYS = 30 * 24 * 3_600_000;

interface Dependencies {
  orders: OrderRepository;
  products: ProductRepository;
  tokens: TokenGenerator;
  clock: Clock;
}

export function makeOrderService({ orders, products, tokens, clock }: Dependencies) {
  async function getById(id: string): Promise<Order> {
    const order = await orders.findById(id);
    if (!order) throw notFound('Pedido');
    return order;
  }

  return {
    getById,
    list: (filter: OrderFilter) => orders.list(filter),
    listByAccount: (accountId: string) => orders.listByAccount(accountId),

    /** O comprador acompanha o pedido sem cadastro, com o código secreto recebido na compra. */
    async track(code: string, accessToken: string): Promise<Order> {
      const order = await orders.findByCode(code);
      // Comparar os hashes evita revelar o código pelo tempo de resposta.
      if (!order || tokens.hash(order.accessToken) !== tokens.hash(accessToken))
        throw notFound('Pedido');
      return order;
    },

    async transition(id: string, command: OrderTransition): Promise<Order> {
      const order = await getById(id);
      const changes =
        command.status === 'shipped' ? { trackingCode: command.trackingCode || null } : {};
      const updated = transitionOrder(order, command.status, { ...changes, attentionNote: null });
      const stock = command.status === 'canceled' ? 'release' : undefined;
      if (!(await orders.update(updated, order.status, stock))) {
        throw new DomainError(
          'conflict',
          'order_changed',
          'O pedido mudou enquanto você editava. Abra-o de novo.',
        );
      }
      return updated;
    },

    async dashboard() {
      const since = new Date(clock().getTime() - THIRTY_DAYS);
      const { toPrepare, preparing, awaitingPayment, paidCents } = await orders.summary(since);
      const lowStock = await products.findLowStock(LOW_STOCK_THRESHOLD);
      return {
        ordersToPrepare: toPrepare,
        ordersPreparing: preparing,
        ordersAwaitingPayment: awaitingPayment,
        paidLast30DaysCents: paidCents,
        lowStock: lowStock.map(({ product, variant }) => ({
          productId: product.id,
          productName: product.name,
          size: variant.size,
          color: variant.color,
          stock: variant.stock,
        })),
      };
    },
  };
}

export type OrderService = ReturnType<typeof makeOrderService>;
