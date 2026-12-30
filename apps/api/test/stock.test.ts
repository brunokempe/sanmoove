import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN, orderInput, productCommand, startStore, type Store } from './support.ts';

let store: Store;
let cookies: Record<string, string>;
beforeEach(async () => {
  store = await startStore();
  await store.access.register(ADMIN.email, ADMIN.password);
  const response = await store.app.inject({
    method: 'POST',
    url: '/api/admin/session',
    payload: ADMIN,
  });
  cookies = Object.fromEntries(response.cookies.map(({ name, value }) => [name, value]));
});
afterEach(() => store.close());

async function createLegging() {
  const product = await store.catalog.create(
    productCommand({
      variants: [
        { sku: 'LEG-P', size: 'P', color: 'Preto', colorHex: '#000000', stock: 3 },
        { sku: 'LEG-M', size: 'M', color: 'Preto', colorHex: '#000000', stock: 0 },
      ],
    }),
  );
  const [small, medium] = product.variants;
  if (!small || !medium) throw new Error('variações não criadas');
  return { product, small, medium };
}

const register = (payload: object) =>
  store.app.inject({ method: 'POST', url: '/api/admin/stock/movements', cookies, payload });

const stockOf = async (productId: string) =>
  (await store.catalog.getById(productId)).variants.map(({ stock }) => stock);

describe('ajuste de estoque', () => {
  it.each(['/stock', '/stock/movements'])('protege %s', async (path) => {
    expect((await store.app.inject({ url: `/api/admin${path}` })).statusCode).toBe(401);
  });

  it('soma a entrada, baixa a venda da loja e corrige pela contagem', async () => {
    const { product, small, medium } = await createLegging();

    const restock = await register({
      kind: 'restock',
      note: 'Nota 123',
      items: [
        { variantId: small.id, quantity: 2 },
        { variantId: medium.id, quantity: 5 },
      ],
    });
    expect(restock.statusCode).toBe(201);
    expect(await stockOf(product.id)).toEqual([5, 5]);

    await register({ kind: 'store_sale', items: [{ variantId: medium.id, quantity: 1 }] });
    await register({ kind: 'count', items: [{ variantId: small.id, quantity: 0 }] });
    expect(await stockOf(product.id)).toEqual([0, 4]);

    const history = await store.app.inject({ url: '/api/admin/stock/movements', cookies });
    expect(history.json().total).toBe(4);
    expect(history.json().items[0]).toMatchObject({
      kind: 'count',
      sku: 'LEG-P',
      change: -5,
      stockAfter: 0,
      author: ADMIN.email,
    });
    expect(history.json().items.at(-1)).toMatchObject({ kind: 'restock', note: 'Nota 123' });
  });

  it('não deixa sair mais do que há e não grava nada do lote', async () => {
    const { product, small, medium } = await createLegging();
    const response = await register({
      kind: 'loss',
      items: [
        { variantId: small.id, quantity: 1 },
        { variantId: medium.id, quantity: 1 },
      ],
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('insufficient_stock');
    expect(await stockOf(product.id)).toEqual([3, 0]);
    const history = await store.app.inject({ url: '/api/admin/stock/movements', cookies });
    expect(history.json().total).toBe(0);
  });

  it('recusa quantidade zero fora da contagem e variação repetida', async () => {
    const { small } = await createLegging();
    const zero = await register({ kind: 'restock', items: [{ variantId: small.id, quantity: 0 }] });
    expect(zero.statusCode).toBe(400);
    const repeated = await register({
      kind: 'restock',
      items: [
        { variantId: small.id, quantity: 1 },
        { variantId: small.id, quantity: 1 },
      ],
    });
    expect(repeated.statusCode).toBe(400);
    const unknown = await register({
      kind: 'restock',
      items: [{ variantId: crypto.randomUUID(), quantity: 1 }],
    });
    expect(unknown.statusCode).toBe(404);
  });

  it('lista variações por nome ou SKU e filtra estoque baixo', async () => {
    await createLegging();
    await store.catalog.create(
      productCommand({
        slug: 'maio-bracada',
        name: 'Maiô Braçada',
        variants: [{ sku: 'MAI-G', size: 'G', color: 'Azul', colorHex: '#0000ff', stock: 10 }],
      }),
    );
    const bySku = await store.app.inject({ url: '/api/admin/stock?search=mai-g', cookies });
    expect(bySku.json().items.map(({ sku }: { sku: string }) => sku)).toEqual(['MAI-G']);
    const byName = await store.app.inject({ url: '/api/admin/stock?search=maio', cookies });
    expect(byName.json().total).toBe(1);
    const low = await store.app.inject({ url: '/api/admin/stock?lowOnly=true', cookies });
    expect(low.json().items.map(({ sku }: { sku: string }) => sku)).toEqual(['LEG-P', 'LEG-M']);
  });

  it('convive com as vendas do site sem perder unidades', async () => {
    const { product, small } = await createLegging();
    const sale = await store.app.inject({
      method: 'POST',
      url: '/api/orders',
      payload: orderInput(small.id),
    });
    expect(sale.statusCode).toBe(201);
    await register({ kind: 'restock', items: [{ variantId: small.id, quantity: 4 }] });
    expect(await stockOf(product.id)).toEqual([6, 0]);
  });
});
