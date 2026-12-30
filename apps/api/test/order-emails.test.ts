import type { PlaceOrderInput } from '@sanmoove/contracts';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { EmailMessage } from '../src/application/ports/gateways.ts';
import { makeFakeMailer } from '../src/infrastructure/email/fake-mailer.ts';
import { loadEnv } from '../src/infrastructure/config/env.ts';
import { ADMIN, orderInput, productCommand, startStore, type Store } from './support.ts';

const START = new Date('2026-12-19T12:00:00Z');
const HOUR = 3_600_000;
let store: Store;
let now = START;
let online = true;
let inbox: EmailMessage[] = [];
afterEach(() => store.close());

async function buy(changes: Partial<PlaceOrderInput> = {}) {
  now = START;
  online = true;
  inbox = [];
  store = await startStore({
    clock: () => now,
    mailer: {
      async send(message) {
        if (!online) throw new Error('provedor fora do ar');
        inbox.push(message);
      },
    },
  });
  const product = await store.catalog.create(productCommand());
  const response = await store.app.inject({
    method: 'POST',
    url: '/api/orders',
    payload: orderInput(product.variants[0]?.id ?? '', changes),
  });
  expect(response.statusCode).toBe(201);
  const [order] = (await store.orders.list({ page: 1, pageSize: 1 })).items;
  if (!order) throw new Error('Pedido não gravado');
  const pay = async () => store.simulatePayment?.(order.payment.gatewayId ?? '');
  return { order, pay };
}

/** Roda o envio e devolve só os assuntos novos. */
async function sent() {
  const before = inbox.length;
  await store.orderEmails.sendPending();
  return inbox.slice(before).map(({ subject }) => subject);
}

const LOCAL = {
  address: {
    postalCode: '13873-000',
    street: 'Rua Silva Jardim',
    number: '10',
    complement: '',
    district: 'Pratinha',
    city: 'São João da Boa Vista',
    state: 'SP' as const,
  },
  expectedTotalCents: 10000,
};

describe('e-mails do pedido', () => {
  it('avisa cada etapa uma vez: recebido, pago, em separação e enviado', async () => {
    const { order, pay } = await buy();
    expect(await sent()).toEqual([`Recebemos seu pedido ${order.code}`]);

    await pay();
    await pay();
    expect(await sent()).toEqual([`Pedido ${order.code} confirmado: pagamento aprovado`]);

    await store.orders.transition(order.id, { status: 'preparing' });
    expect(await sent()).toEqual([`Estamos separando seu pedido ${order.code}`]);

    await store.orders.transition(order.id, { status: 'shipped', trackingCode: 'BR123' });
    expect(await sent()).toEqual([`Pedido ${order.code} enviado`]);
    expect(inbox.at(-1)?.text).toContain('BR123');

    await store.orders.transition(order.id, { status: 'delivered' });
    expect(await sent()).toEqual([]);
    expect(inbox.every(({ to }) => to === 'ana@example.com')).toBe(true);
    expect(inbox[0]?.html).toContain(`/pedido/${order.code}#${order.accessToken}`);
  });

  it('cartão aprovado na hora recebe só a confirmação', async () => {
    const { order } = await buy({
      payment: { method: 'credit_card', cardToken: 'tok', installments: 1 },
    });
    expect(order.status).toBe('paid');
    expect(await sent()).toEqual([`Pedido ${order.code} confirmado: pagamento aprovado`]);
  });

  it.each([
    ['local-delivery', 'saiu para entrega'],
    ['pickup', 'pronto para retirada'],
  ])('na cidade da loja, %s avisa que o pedido %s', async (shippingServiceId, ending) => {
    const { order, pay } = await buy({ ...LOCAL, shippingServiceId });
    await pay();
    await store.orders.transition(order.id, { status: 'preparing' });
    await store.orders.transition(order.id, { status: 'shipped', trackingCode: '' });
    expect((await sent()).at(-1)).toBe(`Pedido ${order.code} ${ending}`);
  });

  it('com o provedor fora do ar, a venda segue e o aviso é reenviado depois', async () => {
    const { order, pay } = await buy();
    await sent();
    online = false;
    await pay();
    expect(await sent()).toEqual([]);
    expect((await store.orders.getById(order.id)).status).toBe('paid');

    online = true;
    expect(await sent()).toEqual([]);
    now = new Date(now.getTime() + HOUR);
    expect(await sent()).toHaveLength(1);
  });

  it('desiste depois de várias falhas e mostra o motivo no painel', async () => {
    const { order } = await buy();
    online = false;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await sent();
      now = new Date(now.getTime() + 13 * HOUR);
    }
    online = true;
    expect(await sent()).toEqual([]);

    await store.access.register(ADMIN.email, ADMIN.password);
    const login = await store.app.inject({
      method: 'POST',
      url: '/api/admin/session',
      payload: ADMIN,
    });
    const [cookie] = login.cookies;
    const detail = await store.app.inject({
      url: `/api/admin/orders/${order.id}`,
      cookies: { [cookie?.name ?? '']: cookie?.value ?? '' },
    });
    expect(detail.json().emails).toEqual([
      { kind: 'received', sentAt: null, failedReason: 'provedor fora do ar' },
    ]);
  });

  it('não pede pagamento de pedido cancelado nem confirma pagamento atrasado', async () => {
    const { order, pay } = await buy();
    await store.orders.transition(order.id, { status: 'canceled' });
    expect(await sent()).toEqual([]);

    await pay();
    expect((await store.orders.getById(order.id)).status).toBe('paid');
    expect(await sent()).toEqual([]);
  });

  it('mostra a logo da loja, que vai junto com a mensagem', async () => {
    await buy();
    await sent();
    const [message] = inbox;
    if (!message) throw new Error('Nenhum e-mail');
    expect(message.html).toContain('cid:logo@sanmoove');

    const directory = mkdtempSync(join(tmpdir(), 'emails-'));
    await makeFakeMailer(directory).send(message);
    const [file = ''] = readdirSync(directory);
    const saved = readFileSync(join(directory, file), 'utf8');
    expect(saved).toContain('src="data:image/png;base64,iVBOR');
    expect(saved).not.toContain('cid:');
  });

  it('não leva para o e-mail o que alguém digitar no lugar do nome', async () => {
    const { order } = await buy({
      customer: { ...orderInput('').customer, name: 'http://golpe.example <b>Clique</b>' },
    });
    await sent();
    expect(order.customer.name).toContain('golpe');
    expect(inbox[0]?.html).not.toContain('golpe');
    expect(inbox[0]?.text).toContain('Olá!');
  });
});

it('exige os dados do SMTP e proíbe o simulador com as vendas abertas em produção', () => {
  store = { close: async () => {} } as Store;
  expect(() => loadEnv({ EMAIL_PROVIDER: 'smtp' })).toThrow(/SMTP_HOST/);
  expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/EMAIL_PROVIDER/);
  expect(() => loadEnv({ NODE_ENV: 'production', SALES_OPEN: 'false' })).not.toThrow();
});
