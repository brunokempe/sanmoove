import { storeSettingsInput } from '@sanmoove/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/infrastructure/config/env.ts';
import { makeGoogleGateway, readIdToken } from '../src/infrastructure/identity/google-gateway.ts';
import { orderInput, productCommand, startStore, type Store } from './support.ts';

type Cookies = Record<string, string>;
const ANA = { name: 'Ana Souza', email: 'ana@example.com', password: 'senha-da-ana' };
const GOOGLE_EMAIL = 'cliente.google@example.com';

let store: Store;
beforeEach(async () => {
  store = await startStore();
});
afterEach(() => store.close());

async function send(
  method: 'GET' | 'POST' | 'DELETE',
  url: string,
  cookies: Cookies = {},
  payload?: object,
) {
  const response = await store.app.inject({ method, url, cookies, ...(payload && { payload }) });
  return {
    status: response.statusCode,
    location: response.headers.location ?? '',
    body: response.body ? JSON.parse(response.body) : null,
    cookies: Object.fromEntries(response.cookies.map(({ name, value }) => [name, value])),
  };
}
const register = (changes: Partial<typeof ANA> = {}) =>
  send('POST', '/api/account', {}, { ...ANA, ...changes });
const signIn = (password = ANA.password, email = ANA.email) =>
  send('POST', '/api/account/session', {}, { email, password });
const whoAmI = async (cookies: Cookies) =>
  (await send('GET', '/api/account', cookies)).body.account;

describe('conta com e-mail e senha', () => {
  it('cadastra, reconhece, sai e entra de novo', async () => {
    const { status, cookies } = await register();
    expect(status).toBe(201);
    expect(await whoAmI(cookies)).toEqual({ name: ANA.name, email: ANA.email });
    await send('DELETE', '/api/account/session', cookies);
    expect(await whoAmI(cookies)).toBeNull();
    expect(await whoAmI((await signIn()).cookies)).toMatchObject({ email: ANA.email });
  });

  it('recusa e-mail repetido, senha curta e senha errada', async () => {
    await register();
    expect((await register({ email: 'ANA@example.com' })).body.error.code).toBe('email_exists');
    expect((await register({ password: 'curta' })).body.error.fields).toHaveProperty('password');
    expect((await signIn('errada')).status).toBe(401);
    expect((await signIn('errada', 'ninguem@example.com')).status).toBe(401);
  });

  it('não dá acesso ao painel da loja', async () => {
    const { cookies } = await register();
    expect((await send('GET', '/api/admin/orders', cookies)).status).toBe(401);
  });
});

describe('compras da conta', () => {
  it('mostra só os pedidos de quem entrou e lembra o último endereço', async () => {
    const product = await store.catalog.create(productCommand());
    const payload = () => orderInput(product.variants[0]?.id ?? '');
    const ana = (await register()).cookies;
    const bia = (await register({ email: 'bia@example.com' })).cookies;
    const placed = await send('POST', '/api/orders', ana, payload());
    await send('POST', '/api/orders', {}, payload());

    const orders = (await send('GET', '/api/account/orders', ana)).body;
    expect(orders).toEqual([placed.body]);
    expect(
      (await send('GET', '/api/account/last-delivery', ana)).body.lastDelivery.address,
    ).toMatchObject({
      street: 'Avenida Paulista',
    });
    expect((await send('GET', '/api/account/orders', bia)).body).toEqual([]);
    expect((await send('GET', '/api/account/orders')).status).toBe(401);
  });

  it('exclui a conta e mantém o pedido na loja', async () => {
    const product = await store.catalog.create(productCommand());
    const { cookies } = await register();
    await send('POST', '/api/orders', cookies, orderInput(product.variants[0]?.id ?? ''));
    expect((await send('DELETE', '/api/account', cookies)).status).toBe(204);
    expect(await whoAmI(cookies)).toBeNull();
    expect((await signIn()).status).toBe(401);
    expect((await store.orders.list({ page: 1, pageSize: 10 })).total).toBe(1);
  });
});

describe('entrar com Google', () => {
  async function googleSignIn(returnTo = '/finalizar') {
    const start = await send('GET', `/api/account/google?voltar=${encodeURIComponent(returnTo)}`);
    const { pathname, search } = new URL(start.location);
    return { start, callback: () => send('GET', pathname + search, start.cookies) };
  }

  it('cria a conta, volta para onde a pessoa estava e não duplica', async () => {
    const first = await (await googleSignIn()).callback();
    expect(first.location).toBe('http://localhost:5173/finalizar');
    expect(await whoAmI(first.cookies)).toMatchObject({ email: GOOGLE_EMAIL });
    const second = await (await googleSignIn()).callback();
    expect(await whoAmI(second.cookies)).toMatchObject({ email: GOOGLE_EMAIL });
  });

  it('nunca redireciona para outro site', async () => {
    for (const hostile of ['https://mal.example', '//mal.example', '/\\mal.example']) {
      expect((await (await googleSignIn(hostile)).callback()).location).toBe(
        'http://localhost:5173/',
      );
    }
  });

  it('recusa retorno forjado ou cancelado', async () => {
    const { start } = await googleSignIn();
    const failed = 'http://localhost:5173/entrar?erro=google';
    const attempt = async (query: string, cookies: Cookies) =>
      (await send('GET', `/api/account/google/callback?${query}`, cookies)).location;
    expect(await attempt('code=x&state=outro', start.cookies)).toBe(failed);
    expect(await attempt('code=x&state=qualquer', {})).toBe(failed);
    expect(await attempt('error=access_denied', start.cookies)).toBe(failed);
  });

  it('tira o acesso de quem cadastrou antes o e-mail de outra pessoa', async () => {
    const intruder = await register({ email: GOOGLE_EMAIL });
    const owner = await (await googleSignIn()).callback();
    expect(await whoAmI(owner.cookies)).toMatchObject({ email: GOOGLE_EMAIL });
    expect(await whoAmI(intruder.cookies)).toBeNull();
    expect((await signIn(ANA.password, GOOGLE_EMAIL)).status).toBe(401);
  });

  it('monta o pedido de autorização com state, nonce e PKCE', () => {
    const gateway = makeGoogleGateway({
      clientId: 'loja',
      clientSecret: 's',
      callbackUrl: 'https://loja/cb',
    });
    const url = new URL(gateway.authorizationUrl({ state: 'a', nonce: 'b', codeVerifier: 'c' }));
    expect(url.origin).toBe('https://accounts.google.com');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'loja',
      redirect_uri: 'https://loja/cb',
      state: 'a',
      nonce: 'b',
      code_challenge: 'Ln0sA6lQeuJl7PW1NWiFpTOTogKdJBOUmXJloaJa78Y',
      code_challenge_method: 'S256',
    });
  });

  it('só aceita id_token válido, desta loja e com e-mail verificado', () => {
    const now = new Date('2026-12-19T12:00:00Z');
    const claims = {
      iss: 'https://accounts.google.com',
      aud: 'loja',
      exp: now.getTime() / 1000 + 60,
      nonce: 'n',
      sub: '123',
      email: 'Ana@Example.com',
      email_verified: true,
      name: 'Ana',
    };
    const read = (changes: object) => {
      const payload = Buffer.from(JSON.stringify({ ...claims, ...changes })).toString('base64url');
      return readIdToken(`x.${payload}.x`, { clientId: 'loja', nonce: 'n', now });
    };
    expect(read({})).toEqual({ googleId: '123', email: 'ana@example.com', name: 'Ana' });
    for (const bad of [
      { aud: 'outra' },
      { nonce: 'x' },
      { exp: 1 },
      { email_verified: false },
      { iss: 'mal' },
    ]) {
      expect(() => read(bad)).toThrow();
    }
  });

  it('avisa quando só uma das chaves foi preenchida', () => {
    expect(() => loadEnv({ GOOGLE_CLIENT_SECRET: 'x' })).toThrow(/GOOGLE_CLIENT_ID/);
    expect(() => loadEnv({ GOOGLE_CLIENT_ID: 'x' })).toThrow(/GOOGLE_CLIENT_SECRET/);
  });

  it('fica desligado sem as chaves', async () => {
    expect((await send('GET', '/api/store')).body.googleSignIn).toBe(true);
    await store.close();
    store = await startStore({ google: null });
    expect((await send('GET', '/api/store')).body.googleSignIn).toBe(false);
    expect((await send('GET', '/api/account/google')).status).toBe(404);
  });
});

it('aceita o Instagram como link ou @', () => {
  const read = (value: string) => storeSettingsInput.shape.instagram.safeParse(value).data;
  expect(read('https://www.instagram.com/san_moove/')).toBe('san_moove');
  expect(read('@san_moove')).toBe('san_moove');
  expect(read('https://mal.example/x')).toBeUndefined();
});
