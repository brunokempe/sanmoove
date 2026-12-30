import type { PlaceOrderInput } from '@sanmoove/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import {
  PaymentRejectedError,
  type PaymentGateway,
  type PaymentStatus,
} from '../src/application/ports/gateways.ts';
import type { Product } from '../src/domain/product.ts';
import { orderInput, productCommand, startStore, type Store } from './support.ts';

const START = new Date('2026-12-19T12:00:00Z');
let store: Store;
let product: Product;
let now = START;
afterEach(() => store.close());

async function open(payments?: PaymentGateway) {
  now = START;
  store = await startStore({ clock: () => now, ...(payments && { payments }) });
  product = await store.catalog.create(productCommand());
}
const variantId = () => product.variants[0]?.id ?? '';
const stock = async () => (await store.catalog.getById(product.id)).variants[0]?.stock;
const place = (payload: PlaceOrderInput) =>
  store.app.inject({ method: 'POST', url: '/api/orders', payload });
const lastOrder = async () => (await store.orders.list({ page: 1, pageSize: 1 })).items[0];
const notify = (data: object) =>
  store.app.inject({
    method: 'POST',
    url: '/api/webhooks/stone',
    payload: { type: 'order.paid', data },
  });

const PENDING_CHARGE = { gatewayId: 'or_abc', status: 'pending', pix: null, boleto: null } as const;

/** Provedor controlado pelo teste: `remote.status` é a situação da cobrança "lá fora". */
function gatewayReturning(charge: PaymentGateway['charge'], status: PaymentStatus = 'pending') {
  const remote = { status, orderCode: '' };
  const gateway: PaymentGateway = {
    charge(order, token) {
      remote.orderCode = order.code;
      return charge(order, token);
    },
    fetchPayment: async () => ({ ...remote }),
  };
  return { gateway, remote };
}

describe('finalizar compra', () => {
  it('cria o pedido com Pix, baixa o estoque e permite acompanhar com o código secreto', async () => {
    await open();
    const response = await place(orderInput(variantId()));
    expect(response.statusCode).toBe(201);
    const { order, accessToken } = response.json();
    expect(order).toMatchObject({ status: 'awaiting_payment', totalCents: 11670 });
    expect(order.payment.pix.qrCode).toContain(order.code);
    expect(await stock()).toBe(2);

    const track = (token: string) =>
      store.app.inject({ url: `/api/orders/${order.code}`, headers: { 'x-order-token': token } });
    expect((await track(accessToken)).statusCode).toBe(200);
    expect((await track(accessToken)).body).not.toContain('52998224725');
    expect((await track('errado')).statusCode).toBe(404);
  });

  it('não duplica o pedido quando o envio se repete', async () => {
    await open();
    const input = orderInput(variantId());
    const first = await place(input);
    const second = await place(input);
    expect(second.json().order.code).toBe(first.json().order.code);
    expect(await stock()).toBe(2);
  });

  it('não vende mais do que o estoque em compras simultâneas', async () => {
    await open();
    const responses = await Promise.all(
      Array.from({ length: 6 }, () => place(orderInput(variantId()))),
    );
    expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([
      201, 201, 201, 409, 409, 409,
    ]);
    expect(await stock()).toBe(0);
  });

  it('recusa quando o preço mudou desde a cotação', async () => {
    await open();
    const response = await place(orderInput(variantId(), { expectedTotalCents: 100 }));
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('total_changed');
    expect(await stock()).toBe(3);
  });

  it('recusa CPF inválido e parcelamento acima do permitido', async () => {
    await open();
    const input = orderInput(variantId());
    const badCpf = await place({
      ...input,
      customer: { ...input.customer, cpf: '111.111.111-11' },
    });
    expect(badCpf.json().error.code).toBe('invalid_cpf');
    const payment = { method: 'credit_card', cardToken: 'x', installments: 12 } as const;
    expect((await place({ ...input, payment })).json().error.code).toBe('invalid_installments');
  });

  it('aplica o cupom, conta o uso e respeita o limite', async () => {
    await open();
    await store.coupons.create({
      code: 'DEZ',
      kind: 'percent',
      value: 10,
      minSubtotalCents: 0,
      usageLimit: 1,
      expiresAt: null,
      active: true,
    });
    const input = () => orderInput(variantId(), { couponCode: 'dez', expectedTotalCents: 10670 });
    expect((await place(input())).json().order.discountCents).toBe(1000);
    expect((await place(input())).json().error.code).toBe('coupon_rejected');
  });
});

describe('pagamento', () => {
  it('devolve o estoque quando o cartão é recusado', async () => {
    const { gateway } = gatewayReturning(() =>
      Promise.reject(new PaymentRejectedError('recusado')),
    );
    await open(gateway);
    const payment = { method: 'credit_card', cardToken: 'x', installments: 1 } as const;
    const response = await place(orderInput(variantId(), { payment }));
    expect(response.json().error.code).toBe('payment_rejected');
    expect(await stock()).toBe(3);
    expect((await lastOrder())?.status).toBe('canceled');
  });

  it('mantém o pedido aberto quando o provedor não responde e confirma pelo aviso', async () => {
    const { gateway } = gatewayReturning(() => Promise.reject(new Error('timeout')), 'paid');
    await open(gateway);
    expect((await place(orderInput(variantId()))).statusCode).toBe(201);
    expect((await lastOrder())?.status).toBe('awaiting_payment');
    await notify({ id: 'or_abc' });
    expect((await lastOrder())?.status).toBe('paid');
  });

  it('não confia no aviso: o que vale é a situação consultada no provedor', async () => {
    const { gateway } = gatewayReturning(async () => PENDING_CHARGE);
    await open(gateway);
    await place(orderInput(variantId()));
    await notify({ id: 'or_abc', status: 'paid' });
    expect((await lastOrder())?.status).toBe('awaiting_payment');
  });

  it('cancela o Pix vencido e devolve o estoque uma única vez', async () => {
    await open();
    await place(orderInput(variantId()));
    await store.paymentSync.expireUnpaidOrders();
    expect(await stock()).toBe(2);
    now = new Date('2026-12-19T13:00:01Z');
    await store.paymentSync.expireUnpaidOrders();
    await store.paymentSync.expireUnpaidOrders();
    expect((await lastOrder())?.status).toBe('canceled');
    expect(await stock()).toBe(3);
  });

  it('reabre com alerta o pedido pago depois do cancelamento', async () => {
    const { gateway, remote } = gatewayReturning(async () => PENDING_CHARGE);
    await open(gateway);
    await place(orderInput(variantId()));
    now = new Date('2026-12-20T12:00:00Z');
    await store.paymentSync.expireUnpaidOrders();
    remote.status = 'paid';
    await store.paymentSync.handleNotification('or_abc');
    const order = await lastOrder();
    expect(order?.status).toBe('paid');
    expect(order?.attentionNote).toContain('depois do cancelamento');
    expect(await stock()).toBe(2);
  });
});
