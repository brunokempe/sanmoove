import { afterEach, beforeEach, expect, it } from 'vitest';
import { orderInput, productCommand, startStore, type Store } from './support.ts';

let store: Store;
let variantId: string;
beforeEach(async () => {
  store = await startStore();
  variantId = (await store.catalog.create(productCommand())).variants[0]?.id ?? '';
});
afterEach(() => store.close());

const place = (postalCode: string, shippingServiceId: string, expectedTotalCents: number) => {
  const input = orderInput(variantId, { shippingServiceId, expectedTotalCents });
  const payload = { ...input, address: { ...input.address, postalCode } };
  return store.app.inject({ method: 'POST', url: '/api/orders', payload });
};

it.each(['local-delivery', 'pickup'])(
  'cobra só as peças com %s na cidade da loja',
  async (service) => {
    const response = await place('13873-000', service, 10000);
    expect(response.statusCode).toBe(201);
    expect(response.json().order).toMatchObject({ totalCents: 10000, shipping: { priceCents: 0 } });
  },
);

it('não aceita retirada ou entrega grátis para outra cidade', async () => {
  for (const service of ['local-delivery', 'pickup']) {
    expect((await place('09220-608', service, 10000)).json().error.code).toBe(
      'shipping_unavailable',
    );
  }
});

it('informa a cidade do CEP', async () => {
  const find = async (code: string) => store.app.inject({ url: `/api/postal-codes/${code}` });
  expect((await find('13873-000')).json().address).toMatchObject({ city: 'São João da Boa Vista' });
  expect((await find('00000-000')).json()).toEqual({ address: null });
  expect((await find('123')).statusCode).toBe(400);
});
