import { createInterface } from 'node:readline/promises';
import { email as emailSchema } from '@sanmoove/contracts';
import { orderEmail } from '../application/orders/order-email-content.ts';
import type { Order } from '../domain/order.ts';
import { loadEnv } from '../infrastructure/config/env.ts';
import { makeContainer, makeMailer } from './container.ts';

/** Envia um aviso de exemplo com a configuração do `.env`, sem criar pedido nenhum. */
const HINTS: Record<string, string> = {
  EAUTH: 'O provedor recusou o acesso: confira SMTP_USER e SMTP_PASSWORD.',
  EENVELOPE: 'O provedor recusou o remetente ou o destinatário: confira EMAIL_FROM.',
  EMESSAGE: 'O provedor recusou a mensagem: confira se EMAIL_FROM é de um domínio liberado.',
  EDNS: 'Servidor não encontrado: confira SMTP_HOST.',
  ESOCKET: 'Não deu para conectar: confira SMTP_HOST, SMTP_PORT e a internet.',
  ECONNECTION: 'Não deu para conectar: confira SMTP_HOST, SMTP_PORT e a internet.',
  ETIMEDOUT: 'O servidor não respondeu: confira SMTP_HOST e SMTP_PORT.',
};

function sampleOrder(to: string): Order {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    code: 'SM-EXEMPLO',
    accessToken: 'exemplo',
    checkoutId: crypto.randomUUID(),
    accountId: null,
    status: 'paid',
    customer: { name: 'Cliente Exemplo', email: to, cpf: '', phone: '' },
    address: {
      postalCode: '',
      street: '',
      number: '',
      complement: '',
      district: '',
      city: '',
      state: '',
    },
    items: [
      {
        variantId: crypto.randomUUID(),
        productName: 'Legging de exemplo',
        sku: 'EXEMPLO',
        size: 'M',
        color: 'Preto',
        unitPriceCents: 9990,
        quantity: 1,
      },
    ],
    subtotalCents: 9990,
    discountCents: 0,
    couponCode: null,
    shipping: {
      kind: 'pickup',
      serviceId: 'pickup',
      carrier: 'SanMoove',
      label: 'Retirada na loja',
      priceCents: 0,
      estimatedDays: 1,
    },
    totalCents: 9990,
    payment: { method: 'pix', installments: 1, gatewayId: null, pix: null, boleto: null },
    trackingCode: null,
    attentionNote: null,
    paymentExpiresAt: now,
    createdAt: now,
  };
}

async function askRecipient() {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await prompt.question('Enviar o teste para qual e-mail? ');
  } finally {
    prompt.close();
  }
}

async function main() {
  const env = loadEnv();
  if (env.EMAIL_PROVIDER === 'fake') {
    throw new Error(
      'O .env está com EMAIL_PROVIDER=fake: nada é enviado. Preencha os dados SMTP e troque para smtp.',
    );
  }
  const recipient = emailSchema.safeParse(process.argv[2] ?? (await askRecipient()));
  if (!recipient.success) throw new Error('Esse e-mail não é válido.');

  const container = makeContainer(env, console);
  try {
    const settings = await container.services.settings.get();
    const message = orderEmail('paid', sampleOrder(recipient.data), settings, env.PUBLIC_URL);
    await makeMailer(env).send({ ...message, subject: `[Teste] ${message.subject}` });
  } finally {
    container.close();
  }
  console.log(`Enviado para ${recipient.data}. Se não aparecer em 1 minuto, olhe no spam.`);
}

try {
  await main();
} catch (error) {
  const code = error instanceof Error && 'code' in error ? String(error.code) : '';
  if (HINTS[code]) console.error(HINTS[code]);
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
