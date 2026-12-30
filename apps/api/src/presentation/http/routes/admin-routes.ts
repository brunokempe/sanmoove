import {
  couponInput,
  loginInput,
  orderQuery,
  orderTransitionInput,
  PAGE_SLUGS,
  pageInput,
  postInput,
  productInput,
  productQuery,
  stockMovementInput,
  stockMovementQuery,
  stockQuery,
  storeSettingsInput,
  type InventorySyncDto,
} from '@sanmoove/contracts';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { SESSION_HOURS } from '../../../application/access/access-service.ts';
import { DomainError } from '../../../domain/errors.ts';
import type { AppServices } from '../../services.ts';
import { toAdminOrderDetailDto, toAdminOrderDto } from '../presenters.ts';

const SESSION_COOKIE = 'sanmoove_admin';
const COOKIE_PATH = '/api/admin';
const idOf = (params: unknown) => z.object({ id: z.uuid() }).parse(params).id;

export interface AdminRoutesOptions {
  services: AppServices;
  secureCookies: boolean;
}

export async function adminRoutes(
  app: FastifyInstance,
  { services, secureCookies }: AdminRoutesOptions,
) {
  const { access } = services;

  app.post(
    '/session',
    { config: { rateLimit: { max: 8, timeWindow: '10 minutes' } } },
    async (request, reply) => {
      const { email, password } = loginInput.parse(request.body);
      const token = await access.signIn(email, password);
      reply.setCookie(SESSION_COOKIE, token, {
        path: COOKIE_PATH,
        httpOnly: true,
        sameSite: 'strict',
        secure: secureCookies,
        maxAge: SESSION_HOURS * 3600,
      });
      return { email };
    },
  );

  await app.register(async (restricted) => {
    restricted.addHook('onRequest', async (request) => {
      await access.authenticate(request.cookies[SESSION_COOKIE]);
    });
    restricted.get('/session', (request) => access.authenticate(request.cookies[SESSION_COOKIE]));
    restricted.delete('/session', async (request, reply) => {
      await access.signOut(request.cookies[SESSION_COOKIE] ?? '');
      return reply.clearCookie(SESSION_COOKIE, { path: COOKIE_PATH }).status(204).send();
    });
    await restricted.register(catalogRoutes, { services });
    await restricted.register(stockRoutes, { services });
    await restricted.register(salesRoutes, { services });
    await restricted.register(contentRoutes, { services });
  });
}

type ServicesOption = Pick<AdminRoutesOptions, 'services'>;

async function catalogRoutes(
  app: FastifyInstance,
  { services: { catalog, images } }: ServicesOption,
) {
  app.get('/products', async (request) => {
    const filter = productQuery.parse(request.query);
    const result = await catalog.search({ ...filter, includeInactive: true });
    return { ...result, page: filter.page, pageSize: filter.pageSize };
  });
  app.get('/products/:id', (request) => catalog.getById(idOf(request.params)));
  app.post('/products', async (request, reply) => {
    const product = await catalog.create(productInput.parse(request.body));
    return reply.status(201).send(product);
  });
  app.put('/products/:id', (request) =>
    catalog.update(idOf(request.params), productInput.parse(request.body)),
  );
  app.delete('/products/:id', async (request, reply) => {
    await catalog.delete(idOf(request.params));
    return reply.status(204).send();
  });
  app.post('/images', async (request, reply) => {
    const file = await request.file();
    if (!file) throw new DomainError('invalid', 'missing_image', 'Escolha uma imagem para enviar.');
    return reply.status(201).send({ url: await images.save(await file.toBuffer()) });
  });
}

async function stockRoutes(
  app: FastifyInstance,
  { services: { stock, access, inventorySync } }: ServicesOption,
) {
  app.get('/inventory-sync', async (): Promise<InventorySyncDto> => {
    const { failed, ...status } = await inventorySync.status();
    return {
      ...status,
      failed: failed.map(({ id, sku, change, createdAt, failedReason }) => ({
        id,
        sku,
        change,
        createdAt,
        failedReason,
      })),
    };
  });
  app.post('/inventory-sync/retry', async (_request, reply) => {
    await inventorySync.retryFailed();
    await inventorySync.run();
    return reply.status(204).send();
  });
  app.delete('/inventory-sync/:entry', async (request, reply) => {
    const { entry } = z.object({ entry: z.coerce.number().int().positive() }).parse(request.params);
    if (!(await inventorySync.discard(entry))) {
      throw new DomainError('not_found', 'not_found', 'Esse aviso já não está na fila.');
    }
    return reply.status(204).send();
  });

  app.get('/stock', async (request) => {
    const filter = stockQuery.parse(request.query);
    return { ...(await stock.list(filter)), page: filter.page, pageSize: filter.pageSize };
  });
  app.get('/stock/movements', async (request) => {
    const filter = stockMovementQuery.parse(request.query);
    return { ...(await stock.history(filter)), page: filter.page, pageSize: filter.pageSize };
  });
  app.post('/stock/movements', async (request, reply) => {
    const { email } = await access.authenticate(request.cookies[SESSION_COOKIE]);
    const movements = await stock.register(stockMovementInput.parse(request.body), email);
    return reply.status(201).send(movements);
  });
}

async function salesRoutes(
  app: FastifyInstance,
  { services: { orders, orderEmails, coupons, newsletter } }: ServicesOption,
) {
  app.get('/dashboard', () => orders.dashboard());

  app.get('/orders', async (request) => {
    const filter = orderQuery.parse(request.query);
    const { items, total } = await orders.list(filter);
    return {
      items: items.map(toAdminOrderDto),
      total,
      page: filter.page,
      pageSize: filter.pageSize,
    };
  });
  app.get('/orders/:id', async (request) => {
    const order = await orders.getById(idOf(request.params));
    return toAdminOrderDetailDto(order, await orderEmails.listByOrder(order.id));
  });
  app.post('/orders/:id/transitions', async (request) =>
    toAdminOrderDto(
      await orders.transition(idOf(request.params), orderTransitionInput.parse(request.body)),
    ),
  );

  app.get('/coupons', () => coupons.list());
  app.post('/coupons', async (request, reply) =>
    reply.status(201).send(await coupons.create(couponInput.parse(request.body))),
  );
  app.put('/coupons/:id', (request) =>
    coupons.update(idOf(request.params), couponInput.parse(request.body)),
  );
  app.delete('/coupons/:id', async (request, reply) => {
    await coupons.delete(idOf(request.params));
    return reply.status(204).send();
  });

  app.get('/subscribers', () => newsletter.list());
  app.delete('/subscribers/:email', async (request, reply) => {
    await newsletter.unsubscribe(z.object({ email: z.string() }).parse(request.params).email);
    return reply.status(204).send();
  });
}

async function contentRoutes(
  app: FastifyInstance,
  { services: { content, settings } }: ServicesOption,
) {
  app.get('/pages', () => content.listPages());
  app.put('/pages/:slug', (request) => {
    const { slug } = z.object({ slug: z.enum(PAGE_SLUGS) }).parse(request.params);
    return content.updatePage(slug, pageInput.parse(request.body));
  });

  app.get('/posts', () => content.listAllPosts());
  app.post('/posts', async (request, reply) =>
    reply.status(201).send(await content.createPost(postInput.parse(request.body))),
  );
  app.put('/posts/:id', (request) =>
    content.updatePost(idOf(request.params), postInput.parse(request.body)),
  );
  app.delete('/posts/:id', async (request, reply) => {
    await content.deletePost(idOf(request.params));
    return reply.status(204).send();
  });

  app.get('/settings', () => settings.get());
  app.put('/settings', async (request) => {
    const changes = storeSettingsInput.parse(request.body);
    await settings.save(changes);
    return changes;
  });
}
