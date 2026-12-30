import type { ChargeResult, PaymentGateway } from '../../application/ports/gateways.ts';

export const DECLINED_CARD_TOKEN = 'fake_declined';

/** Simulador para desenvolvimento: não movimenta dinheiro. Cartão é aprovado; Pix e boleto ficam pendentes. */
export function makeFakePaymentGateway() {
  const charges = new Map<string, { orderCode: string; status: ChargeResult['status'] }>();

  return {
    async charge(order, cardToken) {
      const gatewayId = `fake_${order.id}`;
      const { method } = order.payment;
      const cardStatus = cardToken === DECLINED_CARD_TOKEN ? 'failed' : 'paid';
      const status = method === 'credit_card' ? cardStatus : 'pending';
      charges.set(gatewayId, { orderCode: order.code, status });
      return {
        gatewayId,
        status,
        pix: method === 'pix' ? { qrCode: `PIX-SIMULADO-${order.code}`, qrCodeUrl: null } : null,
        boleto: method === 'boleto' ? { line: `BOLETO-SIMULADO-${order.code}`, url: null } : null,
      };
    },
    async fetchPayment(gatewayId) {
      const charge = charges.get(gatewayId);
      if (!charge) throw new Error('Cobrança simulada não encontrada');
      return charge;
    },
    /** Simula o comprador pagando o Pix ou o boleto. */
    markAsPaid(gatewayId: string) {
      const charge = charges.get(gatewayId);
      if (charge) charge.status = 'paid';
    },
  } satisfies PaymentGateway & { markAsPaid(gatewayId: string): void };
}
