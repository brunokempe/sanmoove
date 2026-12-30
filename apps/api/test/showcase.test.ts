import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/infrastructure/config/env.ts';
import { orderInput, productCommand, startStore, type Store } from './support.ts';

let store: Store;
beforeEach(async () => {
  store = await startStore({}, { SALES_OPEN: 'false' });
});
afterEach(() => store.close());

describe('loja em modo vitrine', () => {
  it('mostra o catálogo e avisa a loja que as vendas estão fechadas', async () => {
    await store.catalog.create(productCommand());
    const info = await store.app.inject({ url: '/api/store' });
    expect(info.json().salesOpen).toBe(false);
    const products = await store.app.inject({ url: '/api/products' });
    expect(products.json().total).toBe(1);
  });

  it('recusa carrinho e pedido sem baixar estoque', async () => {
    const product = await store.catalog.create(productCommand());
    const variantId = product.variants[0]?.id ?? '';
    const quote = await store.app.inject({
      method: 'POST',
      url: '/api/cart/quote',
      payload: { items: [{ variantId, quantity: 1 }] },
    });
    expect(quote.statusCode).toBe(409);
    const order = await store.app.inject({
      method: 'POST',
      url: '/api/orders',
      payload: orderInput(variantId),
    });
    expect(order.statusCode).toBe(409);
    expect(order.json().error.code).toBe('sales_closed');
    expect((await store.catalog.getById(product.id)).variants[0]?.stock).toBe(3);
  });

  it('em produção dispensa Stone e Melhor Envio só enquanto for vitrine', () => {
    expect(loadEnv({ NODE_ENV: 'production', SALES_OPEN: 'false' }).SALES_OPEN).toBe(false);
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/simulador proibido/);
  });
});
