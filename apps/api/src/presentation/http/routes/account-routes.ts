import {
  internalPath,
  loginInput,
  registerInput,
  type AccountSessionDto,
  type LastDeliveryDto,
  type PlacedOrderDto,
} from '@sanmoove/contracts';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ACCOUNT_SESSION_DAYS } from '../../../application/account/account-service.ts';
import type { Account } from '../../../domain/account.ts';
import { DomainError } from '../../../domain/errors.ts';
import type { AppServices } from '../../services.ts';
import { toLastDelivery, toPlacedOrderDto } from '../presenters.ts';

const SESSION_COOKIE = 'sanmoove_account';
const GOOGLE_COOKIE = 'sanmoove_google';
const GOOGLE_PATH = '/api/account/google';
const GOOGLE_MINUTES = 10;
const DAY_SECONDS = 86_400;

/** Guardado no navegador durante a ida ao Google; prova que a volta é da mesma pessoa. */
const googleAttempt = z.object({
  state: z.string().min(1),
  nonce: z.string(),
  codeVerifier: z.string(),
  returnTo: internalPath,
});
const googleCallback = z.object({ code: z.string().min(1), state: z.string() });
const limited = (max: number) => ({ config: { rateLimit: { max, timeWindow: '10 minutes' } } });

export const accountToken = (request: FastifyRequest) => request.cookies[SESSION_COOKIE];

const toSession = (account: Account | null): AccountSessionDto => ({
  account: account && { name: account.name, email: account.email },
});

export interface AccountRoutesOptions {
  services: AppServices;
  publicUrl: string;
  secureCookies: boolean;
}

export async function accountRoutes(app: FastifyInstance, options: AccountRoutesOptions) {
  const { account: accounts, orders } = options.services;
  // `lax` em vez de `strict`: a volta do Google é uma navegação vinda de outro site.
  const cookie = { httpOnly: true, sameSite: 'lax', secure: options.secureCookies } as const;

  const startSession = (reply: FastifyReply, token: string) =>
    reply.setCookie(SESSION_COOKIE, token, {
      ...cookie,
      path: '/api',
      maxAge: ACCOUNT_SESSION_DAYS * DAY_SECONDS,
    });
  const endSession = (reply: FastifyReply) => reply.clearCookie(SESSION_COOKIE, { path: '/api' });

  async function requireAccount(request: FastifyRequest): Promise<Account> {
    const account = await accounts.identify(accountToken(request));
    if (!account) throw new DomainError('unauthorized', 'unauthorized', 'Entre para continuar.');
    return account;
  }

  app.get('/', async (request) => toSession(await accounts.identify(accountToken(request))));

  app.post('/', limited(10), async (request, reply) => {
    const token = await accounts.register(registerInput.parse(request.body));
    startSession(reply, token).status(201);
    return toSession(await accounts.identify(token));
  });

  app.delete('/', async (request, reply) => {
    await accounts.remove((await requireAccount(request)).id);
    return endSession(reply).status(204).send();
  });

  app.post('/session', limited(10), async (request, reply) => {
    const { email, password } = loginInput.parse(request.body);
    const token = await accounts.signIn(email, password);
    startSession(reply, token);
    return toSession(await accounts.identify(token));
  });

  app.delete('/session', async (request, reply) => {
    await accounts.signOut(accountToken(request) ?? '');
    return endSession(reply).status(204).send();
  });

  app.get('/orders', async (request): Promise<PlacedOrderDto[]> => {
    const { id } = await requireAccount(request);
    return (await orders.listByAccount(id)).map(toPlacedOrderDto);
  });

  app.get('/last-delivery', async (request): Promise<LastDeliveryDto> => {
    const { id } = await requireAccount(request);
    return toLastDelivery((await orders.listByAccount(id))[0]);
  });

  const { google } = accounts;
  if (!google) return;

  app.get('/google', limited(30), async (request, reply) => {
    const { voltar } = z.object({ voltar: internalPath }).parse(request.query);
    const { url, handshake } = google.start();
    const attempt = JSON.stringify({ ...handshake, returnTo: voltar });
    return reply
      .setCookie(GOOGLE_COOKIE, attempt, {
        ...cookie,
        path: GOOGLE_PATH,
        maxAge: GOOGLE_MINUTES * 60,
      })
      .redirect(url);
  });

  app.get('/google/callback', limited(30), async (request, reply) => {
    reply.clearCookie(GOOGLE_COOKIE, { path: GOOGLE_PATH });
    try {
      const attempt = googleAttempt.parse(JSON.parse(request.cookies[GOOGLE_COOKIE] ?? 'null'));
      const { code, state } = googleCallback.parse(request.query);
      if (state !== attempt.state) throw new Error('Retorno do Google sem correspondência');
      startSession(reply, await google.finish(code, attempt));
      return reply.redirect(options.publicUrl + attempt.returnTo);
    } catch (error) {
      // Inclui quem desistiu na tela do Google: a pessoa volta para a tela de entrar.
      request.log.warn({ err: error }, 'Login com Google não concluído');
      return reply.redirect(`${options.publicUrl}/entrar?erro=google`);
    }
  });
}
