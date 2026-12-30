import { z } from 'zod';
import {
  PaymentRejectedError,
  type ChargeResult,
  type PaymentGateway,
  type PaymentStatus,
} from '../../application/ports/gateways.ts';
import { BOLETO_DUE_HOURS, type Order } from '../../domain/order.ts';

/** A API de pagamentos online da Stone é a Pagar.me v5. */
const API_URL = 'https://api.pagar.me/core/v5';
const TIMEOUT_MS = 20_000;
const HOUR_MS = 3_600_000;

const orderResponse = z.object({
  id: z.string(),
  code: z.string(),
  status: z.string(),
  charges: z
    .array(
      z.object({
        last_transaction: z
          .object({
            qr_code: z.string().nullish(),
            qr_code_url: z.string().nullish(),
            line: z.string().nullish(),
            pdf: z.string().nullish(),
            url: z.string().nullish(),
          })
          .nullish(),
      }),
    )
    .default([]),
});
type OrderResponse = z.infer<typeof orderResponse>;

const toStatus = (status: string): PaymentStatus => {
  if (status === 'paid') return 'paid';
  return status === 'failed' || status === 'canceled' ? 'failed' : 'pending';
};

function toStoneAddress({ address }: Order) {
  return {
    line_1: [address.number, address.street, address.district].join(', '),
    ...(address.complement && { line_2: address.complement }),
    zip_code: address.postalCode,
    city: address.city,
    state: address.state,
    country: 'BR',
  };
}

function toStonePayment(order: Order, cardToken: string | null) {
  switch (order.payment.method) {
    case 'pix':
      return {
        payment_method: 'pix',
        pix: {
          expires_in: Math.round(
            (Date.parse(order.paymentExpiresAt) - Date.parse(order.createdAt)) / 1000,
          ),
        },
      };
    case 'boleto':
      return {
        payment_method: 'boleto',
        boleto: {
          due_at: new Date(Date.parse(order.createdAt) + BOLETO_DUE_HOURS * HOUR_MS).toISOString(),
          instructions: `Pedido ${order.code} na loja SanMoove`,
        },
      };
    case 'credit_card':
      return {
        payment_method: 'credit_card',
        credit_card: {
          installments: order.payment.installments,
          statement_descriptor: 'SANMOOVE',
          card_token: cardToken,
          card: { billing_address: toStoneAddress(order) },
        },
      };
  }
}

/**
 * O valor vai em um único item já com o desconto, porque a API soma os itens e o frete
 * e não aceita linha de desconto. O detalhe das peças fica no painel da loja.
 */
function toStoneOrder(order: Order, cardToken: string | null) {
  const { customer, shipping } = order;
  const address = toStoneAddress(order);
  const phone = {
    country_code: '55',
    area_code: customer.phone.slice(0, 2),
    number: customer.phone.slice(2),
  };
  return {
    code: order.code,
    customer: {
      name: customer.name,
      email: customer.email,
      type: 'individual',
      document: customer.cpf,
      document_type: 'CPF',
      address,
      phones: { mobile_phone: phone },
    },
    items: [
      {
        code: order.code,
        description: `Pedido ${order.code}`,
        quantity: 1,
        amount: order.totalCents - shipping.priceCents,
      },
    ],
    shipping: {
      amount: shipping.priceCents,
      description: `${shipping.carrier} ${shipping.label}`,
      recipient_name: customer.name,
      address,
    },
    payments: [toStonePayment(order, cardToken)],
  };
}

function toChargeResult(response: OrderResponse): ChargeResult {
  const transaction = response.charges[0]?.last_transaction;
  return {
    gatewayId: response.id,
    status: toStatus(response.status),
    pix: transaction?.qr_code
      ? { qrCode: transaction.qr_code, qrCodeUrl: transaction.qr_code_url ?? null }
      : null,
    boleto: transaction?.line
      ? { line: transaction.line, url: transaction.pdf ?? transaction.url ?? null }
      : null,
  };
}

export function makeStoneGateway({ secretKey }: { secretKey: string }): PaymentGateway {
  const authorization = `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`;

  async function request(path: string, body?: object): Promise<OrderResponse> {
    const response = await fetch(`${API_URL}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { authorization, 'content-type': 'application/json', accept: 'application/json' },
      ...(body && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return orderResponse.parse(await response.json());
    const details = `Stone respondeu ${response.status}: ${(await response.text()).slice(0, 500)}`;
    // Em 408 e 409 a cobrança pode ter sido criada; nos demais 4xx ela certamente não foi.
    const isRefusal =
      response.status >= 400 && response.status < 500 && ![408, 409].includes(response.status);
    throw isRefusal ? new PaymentRejectedError(details) : new Error(details);
  }

  return {
    async charge(order, cardToken) {
      return toChargeResult(await request('/orders', toStoneOrder(order, cardToken)));
    },
    async fetchPayment(gatewayId) {
      const { code, status } = await request(`/orders/${encodeURIComponent(gatewayId)}`);
      return { orderCode: code, status: toStatus(status) };
    },
  };
}
