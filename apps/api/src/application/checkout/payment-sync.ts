import { transitionOrder, type Order } from '../../domain/order.ts';
import type { Clock, Logger, PaymentGateway, PaymentStatus } from '../ports/gateways.ts';
import type { OrderRepository } from '../ports/repositories.ts';

interface Dependencies {
  orders: OrderRepository;
  payments: PaymentGateway;
  clock: Clock;
  logger: Logger;
}

const LATE_PAYMENT_NOTE =
  'Pagamento recebido depois do cancelamento. Confira o estoque antes de enviar ou devolva o valor.';

export function makePaymentSync({ orders, payments, clock, logger }: Dependencies) {
  async function applyStatus(
    order: Order,
    status: PaymentStatus,
    gatewayId: string,
  ): Promise<void> {
    const payment = { ...order.payment, gatewayId };
    if (status === 'paid' && order.status === 'awaiting_payment') {
      await orders.update(
        transitionOrder(order, 'paid', { payment, attentionNote: null }),
        'awaiting_payment',
      );
    }
    if (status === 'paid' && order.status === 'canceled') {
      const revived = transitionOrder(order, 'paid', { payment, attentionNote: LATE_PAYMENT_NOTE });
      await orders.update(revived, 'canceled', 'reserve');
    }
    if (status === 'failed' && order.status === 'awaiting_payment') {
      await orders.update(
        transitionOrder(order, 'canceled', { payment }),
        'awaiting_payment',
        'release',
      );
    }
  }

  async function expire(order: Order): Promise<void> {
    const { gatewayId } = order.payment;
    const status = gatewayId ? (await payments.fetchPayment(gatewayId)).status : 'pending';
    if (gatewayId && status === 'paid') return applyStatus(order, 'paid', gatewayId);
    await orders.update(transitionOrder(order, 'canceled'), 'awaiting_payment', 'release');
  }

  return {
    /**
     * Trata o aviso do provedor. O conteúdo do aviso nunca é aceito como prova:
     * ele só diz qual cobrança consultar diretamente no provedor.
     */
    async handleNotification(gatewayId: string): Promise<void> {
      const { orderCode, status } = await payments.fetchPayment(gatewayId);
      const order = await orders.findByCode(orderCode);
      const registeredId = order?.payment.gatewayId;
      if (!order || (registeredId && registeredId !== gatewayId)) {
        logger.warn({ orderCode }, 'Aviso de pagamento sem pedido correspondente');
        return;
      }
      await applyStatus(order, status, gatewayId);
    },

    /** Libera o estoque dos pedidos não pagos, confirmando antes com o provedor. */
    async expireUnpaidOrders(): Promise<void> {
      for (const order of await orders.findExpired(clock())) {
        try {
          await expire(order);
        } catch (error) {
          logger.error(
            { err: error, orderCode: order.code },
            'Falha ao expirar pedido; nova tentativa em breve',
          );
        }
      }
    },
  };
}

export type PaymentSync = ReturnType<typeof makePaymentSync>;
