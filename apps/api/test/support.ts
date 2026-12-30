import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PlaceOrderInput } from '@sanmoove/contracts';
import fastify from 'fastify';
import type { ProductCommand } from '../src/application/catalog/catalog-service.ts';
import type { GoogleGateway, LocatedAddress } from '../src/application/ports/gateways.ts';
import { loadEnv } from '../src/infrastructure/config/env.ts';
import { makeScryptHasher } from '../src/infrastructure/security/password-hasher.ts';
import { makeContainer, type ContainerOverrides } from '../src/main/container.ts';
import { configureApp } from '../src/presentation/http/app.ts';

export const ADMIN = { email: 'dona@sanmoove.test', password: 'senha-de-teste-123' };

/** Faz o papel do Google nos testes: aceita qualquer código e devolve sempre a mesma pessoa. */
const googleDouble: GoogleGateway = {
  authorizationUrl: ({ state }) =>
    `http://localhost:5173/api/account/google/callback?${new URLSearchParams({ code: 'x', state })}`,
  fetchIdentity: async () => ({
    googleId: 'google-123',
    email: 'cliente.google@example.com',
    name: 'Cliente Google',
  }),
};

const KNOWN_ADDRESSES: Record<string, LocatedAddress> = {
  '13873000': {
    city: 'São João da Boa Vista',
    state: 'SP',
    street: 'Rua Silva Jardim',
    district: 'Pratinha',
  },
};

export const productCommand = (changes: Partial<ProductCommand> = {}): ProductCommand => ({
  slug: 'legging-impulso',
  name: 'Legging Impulso',
  description: 'Legging de compressão',
  lines: ['fitness'],
  audiences: ['feminino'],
  priceCents: 10000,
  compareAtPriceCents: null,
  images: [],
  weightGrams: 300,
  heightCm: 4,
  widthCm: 20,
  lengthCm: 28,
  active: true,
  featured: false,
  variants: [{ sku: 'LEG-P', size: 'P', color: 'Preto', colorHex: '#000000', stock: 3 }],
  ...changes,
});

export async function startStore(
  overrides: ContainerOverrides = {},
  variables: Record<string, string> = {},
) {
  const dataDir = mkdtempSync(join(tmpdir(), 'sanmoove-'));
  const env = loadEnv({ NODE_ENV: 'test', DATA_DIR: dataDir, ...variables });
  const silent = { error: () => {}, warn: () => {} };
  const container = makeContainer(env, silent, {
    databasePath: ':memory:',
    passwords: makeScryptHasher(2 ** 10),
    google: googleDouble,
    addresses: { find: async (code) => KNOWN_ADDRESSES[code] ?? null },
    ...overrides,
  });
  const app = fastify();
  await configureApp(app, container.services, {
    uploadsDir: container.uploadsDir,
    publicUrl: 'http://localhost:5173',
    payment: { provider: 'fake', publicKey: null },
    salesOpen: env.SALES_OPEN,
    webDir: join(dataDir, 'sem-site'),
  });
  return {
    app,
    ...container.services,
    async close() {
      await app.close();
      container.close();
    },
  };
}
export type Store = Awaited<ReturnType<typeof startStore>>;

/** Pedido de uma unidade de R$ 100,00 com o frete mais barato do simulador (R$ 16,70). */
export const orderInput = (
  variantId: string,
  changes: Partial<PlaceOrderInput> = {},
): PlaceOrderInput => ({
  checkoutId: crypto.randomUUID(),
  items: [{ variantId, quantity: 1 }],
  customer: {
    name: 'Ana Souza',
    email: 'ana@example.com',
    cpf: '529.982.247-25',
    phone: '(11) 91234-5678',
  },
  address: {
    postalCode: '01310-100',
    street: 'Avenida Paulista',
    number: '1000',
    complement: '',
    district: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
  },
  shippingServiceId: 'fake-pac',
  payment: { method: 'pix' },
  expectedTotalCents: 11670,
  ...changes,
});
