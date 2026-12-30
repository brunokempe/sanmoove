import { afterEach, expect, it } from 'vitest';
import type { EmailMessage } from '../src/application/ports/gateways.ts';
import { startStore, type Store } from './support.ts';

const ANA = { name: 'Ana Souza', email: 'ana@example.com', password: 'senha-da-ana' };
const DAY = 24 * 3_600_000;

let store: Store;
let now: Date;
let inbox: EmailMessage[];
afterEach(() => store.close());

async function open(variables: Record<string, string> = {}) {
  now = new Date('2026-12-19T12:00:00Z');
  inbox = [];
  const mailer = { send: async (message: EmailMessage) => void inbox.push(message) };
  store = await startStore({ clock: () => now, mailer }, variables);
}
const register = () => store.app.inject({ method: 'POST', url: '/api/account', payload: ANA });

it('dá boas-vindas uma vez só a quem cria conta com senha', async () => {
  await open();
  expect((await register()).statusCode).toBe(201);
  expect((await register()).statusCode).toBe(409);
  await store.welcomeEmails.sendPending();
  await store.account.signIn(ANA.email, ANA.password);
  await store.welcomeEmails.sendPending();

  expect(inbox).toHaveLength(1);
  expect(inbox[0]).toMatchObject({ to: ANA.email, subject: 'Boas-vindas à SanMoove!' });
  expect(inbox[0]?.html).toContain('Olá, Ana!');
  expect(inbox[0]?.html).toContain('/produtos"');
  expect(inbox[0]?.text).toContain('acompanha seus pedidos');
  expect(inbox[0]?.text).not.toContain(ANA.password);
});

it('com o Google, recebe quem é novo e não quem só uniu a conta', async () => {
  await open();
  const enter = async () => {
    const attempt = store.account.google?.start();
    if (attempt) await store.account.google?.finish('x', attempt.handshake);
  };
  await enter();
  await enter();
  await store.welcomeEmails.sendPending();
  expect(inbox.map(({ to }) => to)).toEqual(['cliente.google@example.com']);
  await store.close();

  await open();
  await store.account.register({ ...ANA, email: 'cliente.google@example.com' });
  await enter();
  await store.welcomeEmails.sendPending();
  expect(inbox).toHaveLength(1);
});

it('descarta boas-vindas atrasadas e as de conta excluída', async () => {
  await open();
  await register();
  now = new Date(now.getTime() + 3 * DAY);
  await store.welcomeEmails.sendPending();

  await store.account.register({ ...ANA, email: 'bia@example.com' });
  const account = await store.account.identify(
    await store.account.signIn('bia@example.com', ANA.password),
  );
  await store.account.remove(account?.id ?? '');
  await store.welcomeEmails.sendPending();
  expect(inbox).toEqual([]);
});

it('na vitrine, não fala de pedidos', async () => {
  await open({ SALES_OPEN: 'false' });
  await register();
  await store.welcomeEmails.sendPending();
  expect(inbox[0]?.text).not.toContain('pedidos');
});
