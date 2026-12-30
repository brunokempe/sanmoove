import {
  cartQuoteInput,
  newsletterInput,
  placeOrderInput,
  postalCode,
  productQuery,
  type PlacedOrderDto,
  type PostalCodeDto,
  type ProductListDto,
  type PublicStoreDto,
} from '@sanmoove/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AppServices } from '../../services.ts';
import { toCartQuoteDto, toOrderDto, toPlacedOrderDto } from '../presenters.ts';
import { accountToken } from './account-routes.ts';

const slugOf = (params: unknown) => z.object({ slug: z.string() }).parse(params).slug;
const codeOf = (params: unknown) => z.object({ code: z.string() }).parse(params).code;
const paymentNotification = z.object({ data: z.object({ id: z.string().regex(/^or_\w+$/) }) });
const perMinute = (max: number) => ({ config: { rateLimit: { max, timeWindow: '1 minute' } } });

export interface StoreRoutesOptions {
  services: AppServices;
  payment: PublicStoreDto['payment'];
  salesOpen: boolean;
}

export async function storeRoutes(app: FastifyInstance, options: StoreRoutesOptions) {
  const { services, payment, salesOpen } = options;
  const { catalog, content, orders, newsletter, settings, paymentSync, simulatePayment } = services;

  app.get('/store', async (): Promise<PublicStoreDto> => ({
    ...(await settings.get()),
    payment,
    googleSignIn: services.account.google !== null,
    salesOpen,
  }));

  app.get('/products', async (request): Promise<ProductListDto> => {
    const filter = productQuery.parse(request.query);
    return { ...(await catalog.search(filter)), page: filter.page, pageSize: filter.pageSize };
  });
  app.get('/products/:slug', (request) => catalog.getPublished(slugOf(request.params)));

  app.get('/pages/:slug', (request) => content.getPage(slugOf(request.params)));
  app.get('/posts', () => content.listPublishedPosts());
  app.get('/posts/:slug', (request) => content.getPublishedPost(slugOf(request.params)));

  app.get('/postal-codes/:postalCode', perMinute(60), async (request): Promise<PostalCodeDto> => {
    const params = z.object({ postalCode }).parse(request.params);
    return { address: await services.addresses.find(params.postalCode) };
  });

  app.post('/cart/quote', perMinute(60), async (request) =>
    toCartQuoteDto(await services.quoteCart(cartQuoteInput.parse(request.body))),
  );

  app.post('/orders', perMinute(10), async (request, reply): Promise<PlacedOrderDto> => {
    const account = await services.account.identify(accountToken(request));
    const command = { ...placeOrderInput.parse(request.body), accountId: account?.id ?? null };
    const order = await services.placeOrder(command);
    reply.status(201);
    return toPlacedOrderDto(order);
  });

  // O código secreto vem no cabeçalho para não aparecer em logs nem no histórico.
  const trackOrder = (request: FastifyRequest) =>
    orders.track(
      codeOf(request.params),
      z.string().catch('').parse(request.headers['x-order-token']),
    );
  app.get('/orders/:code', async (request) => toOrderDto(await trackOrder(request)));

  app.post('/newsletter', perMinute(5), async (request, reply) => {
    await newsletter.subscribe(newsletterInput.parse(request.body).email);
    return reply.status(204).send();
  });

  app.post('/webhooks/stone', async (request, reply) => {
    const notification = paymentNotification.safeParse(request.body);
    // Avisos de outros tipos são confirmados para o provedor não ficar reenviando.
    if (notification.success) await paymentSync.handleNotification(notification.data.data.id);
    return reply.status(204).send();
  });

  if (simulatePayment) {
    app.post('/orders/:code/simulate-payment', async (request, reply) => {
      const { gatewayId } = (await trackOrder(request)).payment;
      if (gatewayId) await simulatePayment(gatewayId);
      return reply.status(204).send();
    });
  }
}
