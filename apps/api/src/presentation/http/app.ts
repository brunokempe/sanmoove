import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import type { PublicStoreDto } from '@sanmoove/contracts';
import type { FastifyInstance } from 'fastify';
import { seoRoutes } from '../seo/seo-routes.ts';
import type { AppServices } from '../services.ts';
import { handleError } from './error-handler.ts';
import { accountRoutes } from './routes/account-routes.ts';
import { adminRoutes } from './routes/admin-routes.ts';
import { storeRoutes } from './routes/store-routes.ts';

const DEFAULT_WEB_DIR = fileURLToPath(new URL('../../../../web/dist', import.meta.url));
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** O navegador fala direto com a Stone para transformar o cartão em token e para exibir o QR do Pix. */
const STONE_ORIGIN = 'https://api.pagar.me';

export interface AppOptions {
  publicUrl: string;
  uploadsDir: string;
  payment: PublicStoreDto['payment'];
  /** Padrão `true`; `false` deixa a loja como vitrine. */
  salesOpen?: boolean;
  webDir?: string;
}

export async function configureApp(
  app: FastifyInstance,
  services: AppServices,
  options: AppOptions,
) {
  const publicUrl = options.publicUrl.replace(/\/$/, '');
  const usesHttps = publicUrl.startsWith('https:');
  const uploadsDir = resolve(options.uploadsDir);

  app.setErrorHandler(handleError);
  await app.register(helmet, {
    hsts: usesHttps,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        fontSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', STONE_ORIGIN],
        connectSrc: ["'self'", STONE_ORIGIN],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: usesHttps ? [] : null,
      },
    },
  });
  await app.register(cookie);
  await app.register(rateLimit, { max: 400, timeWindow: '1 minute' });
  await app.register(multipart, { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } });

  mkdirSync(uploadsDir, { recursive: true });
  await app.register(fastifyStatic, {
    root: uploadsDir,
    prefix: '/uploads/',
    immutable: true,
    maxAge: '1y',
  });

  await app.register(storeRoutes, {
    prefix: '/api',
    services,
    payment: options.payment,
    salesOpen: options.salesOpen ?? true,
  });
  await app.register(accountRoutes, {
    prefix: '/api/account',
    services,
    publicUrl,
    secureCookies: usesHttps,
  });
  await app.register(adminRoutes, { prefix: '/api/admin', services, secureCookies: usesHttps });
  app.all('/api/*', (_request, reply) =>
    reply.status(404).send({ error: { code: 'not_found', message: 'Endereço não encontrado.' } }),
  );
  await app.register(seoRoutes, { services, publicUrl, webDir: options.webDir ?? DEFAULT_WEB_DIR });
  return app;
}
