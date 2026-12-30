import fastify, { type FastifyServerOptions } from 'fastify';
import { loadEnv } from '../infrastructure/config/env.ts';
import { configureApp } from '../presentation/http/app.ts';
import { makeContainer } from './container.ts';

const EXPIRATION_INTERVAL_MS = 60_000;
const INVENTORY_SYNC_INTERVAL_MS = 30_000;
const EMAIL_INTERVAL_MS = 10_000;

const env = loadEnv();
/** Confia só nos `hops` proxies mais próximos, como o `trust proxy` numérico do Express. */
const trustHops = (hops: number) => (_address: string, hop: number) => hop < hops;
const options: FastifyServerOptions = {
  logger: true,
  trustProxy: typeof env.TRUST_PROXY === 'number' ? trustHops(env.TRUST_PROXY) : env.TRUST_PROXY,
};
const app = fastify(options);
const container = makeContainer(env, app.log);
await configureApp(app, container.services, {
  uploadsDir: container.uploadsDir,
  publicUrl: env.PUBLIC_URL,
  payment: { provider: env.PAYMENT_PROVIDER, publicKey: env.STONE_PUBLIC_KEY ?? null },
  salesOpen: env.SALES_OPEN,
});

let expirationTimer: NodeJS.Timeout;
async function expireOrders() {
  try {
    await container.services.paymentSync.expireUnpaidOrders();
  } catch (error) {
    app.log.error({ err: error }, 'Falha ao buscar pedidos vencidos');
  }
  expirationTimer = setTimeout(expireOrders, EXPIRATION_INTERVAL_MS);
}

let inventoryTimer: NodeJS.Timeout | undefined;
async function syncInventory() {
  try {
    await container.services.inventorySync.run();
  } catch (error) {
    app.log.error({ err: error }, 'Falha ao sincronizar o estoque com o caixa da loja');
  }
  inventoryTimer = setTimeout(syncInventory, INVENTORY_SYNC_INTERVAL_MS);
}

let emailTimer: NodeJS.Timeout | undefined;
async function sendEmails() {
  const { orderEmails, welcomeEmails } = container.services;
  for (const { sendPending } of [orderEmails, welcomeEmails]) {
    try {
      await sendPending();
    } catch (error) {
      app.log.error({ err: error }, 'Falha ao ler a fila de e-mails');
    }
  }
  emailTimer = setTimeout(sendEmails, EMAIL_INTERVAL_MS);
}

await app.listen({ host: env.HOST, port: env.PORT });
void expireOrders();
// No ar sem provedor (só possível na vitrine), nada é enviado nem gravado em arquivo.
if (env.EMAIL_PROVIDER !== 'fake' || env.NODE_ENV !== 'production') void sendEmails();
if (container.services.inventorySync.enabled) void syncInventory();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    clearTimeout(expirationTimer);
    clearTimeout(inventoryTimer);
    clearTimeout(emailTimer);
    await app.close();
    container.close();
    process.exit(0);
  });
}
