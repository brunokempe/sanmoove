import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/infrastructure/config/env.ts';
import { renderHtml } from '../src/presentation/seo/render-html.ts';
import { ADMIN, productCommand, startStore, type Store } from './support.ts';

let store: Store;
beforeEach(async () => {
  store = await startStore();
});
afterEach(() => store.close());

async function signIn() {
  await store.access.register(ADMIN.email, ADMIN.password);
  const response = await store.app.inject({
    method: 'POST',
    url: '/api/admin/session',
    payload: ADMIN,
  });
  return Object.fromEntries(response.cookies.map(({ name, value }) => [name, value]));
}

const blueVariant = (sku: string) => ({
  sku,
  size: 'M',
  color: 'Azul',
  colorHex: '#0000ff',
  stock: 1,
});

describe('catálogo', () => {
  it('busca sem acento, filtra e conta as opções', async () => {
    await store.catalog.create(productCommand());
    await store.catalog.create(
      productCommand({
        slug: 'maio-bracada',
        name: 'Maiô Braçada',
        lines: ['natacao'],
        variants: [blueVariant('MAI-M')],
      }),
    );
    await store.catalog.create(
      productCommand({ slug: 'oculta', active: false, variants: [blueVariant('X')] }),
    );

    const search = async (query: string) =>
      (await store.app.inject({ url: `/api/products?${query}` })).json();
    expect((await search('search=maio')).items[0].slug).toBe('maio-bracada');
    expect((await search('line=fitness')).total).toBe(1);
    expect((await search('size=P,M')).total).toBe(2);
    expect((await search('size=P&color=Azul')).total).toBe(0);
    expect((await search('')).facets.sizes).toEqual([
      { value: 'M', count: 1 },
      { value: 'P', count: 1 },
    ]);
    expect((await store.app.inject({ url: '/api/products/oculta' })).statusCode).toBe(404);
  });

  it('preserva a venda feita enquanto a peça era editada', async () => {
    const command = productCommand();
    const product = await store.catalog.create(command);
    const [variant] = product.variants;
    if (!variant) throw new Error('A peça deveria ter uma variação');
    const save = (stock: number, loadedStock: number) =>
      store.catalog.update(product.id, {
        ...command,
        variants: [{ ...variant, stock, loadedStock }],
      });
    await save(2, 3);
    expect((await save(10, 3)).variants[0]?.stock).toBe(9);
  });

  it('avisa quando o SKU já existe', async () => {
    await store.catalog.create(productCommand());
    await expect(store.catalog.create(productCommand({ slug: 'outra' }))).rejects.toMatchObject({
      code: 'sku_exists',
    });
  });
});

describe('painel', () => {
  it.each([
    '/products',
    '/orders',
    '/dashboard',
    '/subscribers',
    '/settings',
    '/coupons',
    '/posts',
  ])('protege %s', async (path) => {
    expect((await store.app.inject({ url: `/api/admin${path}` })).statusCode).toBe(401);
  });

  it('entra, cadastra uma peça e sai', async () => {
    const cookies = await signIn();
    const payload = productCommand();
    const created = await store.app.inject({
      method: 'POST',
      url: '/api/admin/products',
      cookies,
      payload,
    });
    expect(created.statusCode).toBe(201);
    await store.app.inject({ method: 'DELETE', url: '/api/admin/session', cookies });
    expect((await store.app.inject({ url: '/api/admin/session', cookies })).statusCode).toBe(401);
  });

  it('recusa senha errada e informa os campos inválidos', async () => {
    const cookies = await signIn();
    const wrong = { ...ADMIN, password: 'x' };
    const refused = await store.app.inject({
      method: 'POST',
      url: '/api/admin/session',
      payload: wrong,
    });
    expect(refused.statusCode).toBe(401);
    const payload = productCommand({ name: '' });
    const invalid = await store.app.inject({
      method: 'POST',
      url: '/api/admin/products',
      cookies,
      payload,
    });
    expect(invalid.json().error.fields).toHaveProperty('name');
  });

  it('só aceita imagem de verdade', async () => {
    await expect(store.images.save(Buffer.from('<svg onload=alert(1)>'))).rejects.toMatchObject({
      code: 'unsupported_image',
    });
    expect(await store.images.save(Buffer.from('89504e470d0a1a0a00', 'hex'))).toMatch(
      /^\/uploads\/.+\.png$/,
    );
  });
});

describe('configuração e SEO', () => {
  it('não sobe em produção com simuladores', () => {
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/simulador proibido/);
  });

  it('escapa o conteúdo das metatags e dos dados estruturados', () => {
    const html = renderHtml(
      '<head><!--seo--><title>x</title><!--/seo--></head>',
      {
        status: 200,
        title: '"><script>',
        description: '',
        indexable: true,
        structuredData: { name: '</script>$&' },
      },
      'http://loja/',
      'http://loja',
    );
    expect(html).toContain('&quot;&gt;&lt;script&gt;');
    expect(html).toContain('\\u003c/script>$&');
    expect(html).not.toContain('<title>x');
  });

  it('lista as peças no sitemap', async () => {
    await store.catalog.create(productCommand());
    expect((await store.app.inject({ url: '/sitemap.xml' })).body).toContain(
      '/produto/legging-impulso',
    );
  });
});
