import type { Order, OrderEmailKind } from '../../domain/order.ts';
import { makeSendQueue } from '../email/send-queue.ts';
import type { Clock, Logger, Mailer } from '../ports/gateways.ts';
import type {
  OrderEmailRepository,
  OrderRepository,
  SettingsRepository,
} from '../ports/repositories.ts';
import { orderEmail } from './order-email-content.ts';

interface Dependencies {
  emails: OrderEmailRepository;
  orders: OrderRepository;
  settings: SettingsRepository;
  mailer: Mailer;
  publicUrl: string;
  clock: Clock;
  logger: Logger;
}

/** O pedido pode ter mudado enquanto o aviso esperava: não pede pagamento do que já foi pago. */
const isStale = (kind: OrderEmailKind, { status }: Order) =>
  status === 'canceled' || (kind === 'received' && status !== 'awaiting_payment');

export function makeOrderEmails(dependencies: Dependencies) {
  const { emails, orders, settings, mailer, publicUrl, clock, logger } = dependencies;

  return {
    sendPending: makeSendQueue({
      queue: emails,
      mailer,
      clock,
      logger,
      async compose({ orderId, kind }) {
        const order = await orders.findById(orderId);
        if (!order || isStale(kind, order)) return null;
        return orderEmail(kind, order, await settings.get(), publicUrl);
      },
    }),
    listByOrder: (orderId: string) => emails.listByOrder(orderId),
  };
}

export type OrderEmails = ReturnType<typeof makeOrderEmails>;
