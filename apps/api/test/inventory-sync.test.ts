import { afterEach, describe, expect, it } from 'vitest';
import {
  InventoryRejectedError,
  type InventoryGateway,
} from '../src/application/ports/gateways.ts';
import { orderInput, productCommand, startStore, type Store } from './support.ts';

/** Faz o papel do caixa da loja física: guarda saldos por SKU e as chaves já recebidas. */
function fakeBalcao(initial: Record<string, number>) {
  const stock = new Map(Object.entries(initial));
  const seen = new Set<string>();
  let online = true;
  let acceptsProducts = true;
  const gateway: InventoryGateway = {
    async pushMovement({ idempotencyKey, sku, change }) {
      if (!online) throw new Error('offline');
      const current = stock.get(sku);
      if (current === undefined) throw new InventoryRejectedError(`SKU ${sku} não existe`);
      if (!seen.has(idempotencyKey)) {
        seen.add(idempotencyKey);
        stock.set(sku, Math.max(current + change, 0));
      }
      return { stock: stock.get(sku) ?? 0, shortfall: 0 };
    },
    async publishProduct({ variants }) {
      if (!online) throw new Error('offline');
      if (!acceptsProducts) throw new InventoryRejectedError('Cadastro recusado');
      for (const { sku, stock: quantity } of variants) {
        if (!stock.has(sku)) stock.set(sku, quantity);
      }
    },
    async fetchStock() {
      if (!online) throw new Error('offline');
      return [...stock].map(([sku, quantity]) => ({ sku, stock: quantity }));
    },
  };
  return {
    gateway,
    stock,
    refuseProducts: () => (acceptsProducts = false),
    acceptProducts: () => (acceptsProducts = true),
    goOffline: () => (online = false),
    goOnline: () => (online = true),
  };
}

let store: Store;
afterEach(() => store.close());

async function setup(balcaoStock: Record<string, number>) {
  const balcao = fakeBalcao(balcaoStock);
  store = await startStore({ inventory: balcao.gateway });
  const product = await store.catalog.create(
    productCommand({
      variants: [
        { sku: 'LEG-P', size: 'P', color: 'Preto', colorHex: '#000000', stock: 3 },
        { sku: 'LEG-M', size: 'M', color: 'Preto', colorHex: '#000000', stock: 3 },
      ],
    }),
  );
  const stockOf = async () =>
    (await store.catalog.getById(product.id)).variants.map(({ stock }) => stock);
  return { balcao, product, stockOf };
}

describe('estoque ligado ao caixa da loja física', () => {
  it('copia o saldo do caixa, inclusive as vendas feitas no balcão', async () => {
    const { balcao, stockOf } = await setup({ 'LEG-P': 5, 'LEG-M': 1 });
    await store.inventorySync.run();
    expect(await stockOf()).toEqual([5, 1]);

    balcao.stock.set('LEG-P', 4);
    await store.inventorySync.run();
    expect(await stockOf()).toEqual([4, 1]);
  });

  it('avisa o caixa de cada venda do site e da devolução quando o pedido cai', async () => {
    const { balcao, product, stockOf } = await setup({ 'LEG-P': 3, 'LEG-M': 3 });
    const small = product.variants[0]?.id ?? '';
    const placed = await store.app.inject({
      method: 'POST',
      url: '/api/orders',
      payload: orderInput(small),
    });
    expect(placed.statusCode).toBe(201);
    await store.inventorySync.run();
    expect(balcao.stock.get('LEG-P')).toBe(2);
    expect(await stockOf()).toEqual([2, 3]);

    await store.inventorySync.run();
    expect(balcao.stock.get('LEG-P')).toBe(2);
  });

  it('sem conexão, guarda a fila e não sobrescreve o saldo do site', async () => {
    const { balcao, product, stockOf } = await setup({ 'LEG-P': 3, 'LEG-M': 3 });
    balcao.goOffline();
    await store.stock.register(
      {
        kind: 'store_sale',
        note: '',
        items: [{ variantId: product.variants[0]?.id ?? '', quantity: 1 }],
      },
      'dona@sanmoove.test',
    );
    expect(await store.inventorySync.run()).toEqual({ pushed: false, updated: 0 });
    expect((await store.inventorySync.status()).pendingCount).toBe(1);
    expect(await stockOf()).toEqual([2, 3]);

    balcao.goOnline();
    await store.inventorySync.run();
    expect(balcao.stock.get('LEG-P')).toBe(2);
    expect((await store.inventorySync.status()).pendingCount).toBe(0);
  });

  it('separa o que o caixa recusou e não deixa a cópia apagar essa mudança', async () => {
    const { balcao, product, stockOf } = await setup({ 'LEG-P': 3 });
    balcao.refuseProducts();
    await store.stock.register(
      {
        kind: 'restock',
        note: '',
        items: [{ variantId: product.variants[1]?.id ?? '', quantity: 2 }],
      },
      'dona@sanmoove.test',
    );
    await store.inventorySync.run();
    const status = await store.inventorySync.status();
    expect(status.failed).toEqual([
      expect.objectContaining({ sku: 'LEG-M', change: 2, failedReason: 'SKU LEG-M não existe' }),
    ]);
    expect(await stockOf()).toEqual([3, 5]);
    expect(status.rejectedProducts).toEqual([
      expect.objectContaining({ reason: 'Cadastro recusado' }),
    ]);

    await store.inventorySync.discard(status.failed[0]?.id ?? 0);
    expect((await store.inventorySync.status()).failed).toEqual([]);
  });

  it('cadastra no caixa a peça criada no site, sem contar duas vezes o que mudou antes', async () => {
    const { balcao, product, stockOf } = await setup({ 'LEG-P': 1 });
    const restock = () =>
      store.stock.register(
        {
          kind: 'restock',
          note: '',
          items: [{ variantId: product.variants[1]?.id ?? '', quantity: 2 }],
        },
        'dona@sanmoove.test',
      );
    balcao.refuseProducts();
    await restock();
    await store.inventorySync.run();
    expect(balcao.stock.has('LEG-M')).toBe(false);

    balcao.acceptProducts();
    await store.inventorySync.run();
    expect(balcao.stock.get('LEG-P')).toBe(1);
    expect(balcao.stock.get('LEG-M')).toBe(5);
    expect(await store.inventorySync.status()).toMatchObject({
      pendingCount: 0,
      failed: [],
      rejectedProducts: [],
    });

    await restock();
    await store.inventorySync.run();
    expect(balcao.stock.get('LEG-M')).toBe(7);
    expect(await stockOf()).toEqual([1, 7]);
  });

  it('sem caixa configurado, a fila não recebe nada', async () => {
    store = await startStore({ inventory: null });
    const product = await store.catalog.create(productCommand());
    await store.stock.register(
      {
        kind: 'restock',
        note: '',
        items: [{ variantId: product.variants[0]?.id ?? '', quantity: 1 }],
      },
      'dona@sanmoove.test',
    );
    expect(await store.inventorySync.status()).toMatchObject({ enabled: false, pendingCount: 0 });
  });
});
