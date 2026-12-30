import { join } from 'node:path';
import { makeAccessService } from '../application/access/access-service.ts';
import { makeWelcomeEmails } from '../application/account/welcome-emails.ts';
import { makeAccountService } from '../application/account/account-service.ts';
import { makeCatalogService } from '../application/catalog/catalog-service.ts';
import { makeInventorySync } from '../application/catalog/inventory-sync.ts';
import { makeStockService } from '../application/catalog/stock-service.ts';
import { makePaymentSync } from '../application/checkout/payment-sync.ts';
import { makePlaceOrder } from '../application/checkout/place-order.ts';
import { makeQuoteCart } from '../application/checkout/quote-cart.ts';
import { makeContentService } from '../application/content/content-service.ts';
import { makeCouponService } from '../application/marketing/coupon-service.ts';
import { makeNewsletterService } from '../application/marketing/newsletter-service.ts';
import { makeOrderEmails } from '../application/orders/order-emails.ts';
import { makeOrderService } from '../application/orders/order-service.ts';
import type {
  AddressLookup,
  Clock,
  GoogleGateway,
  InventoryGateway,
  Logger,
  Mailer,
  PasswordHasher,
  PaymentGateway,
  ShippingGateway,
} from '../application/ports/gateways.ts';
import { DomainError } from '../domain/errors.ts';
import type { Env } from '../infrastructure/config/env.ts';
import { makeAccountRepository } from '../infrastructure/database/account-repository.ts';
import { makeAdminRepository } from '../infrastructure/database/admin-repository.ts';
import { openDatabase } from '../infrastructure/database/connection.ts';
import {
  makeContentRepository,
  makeSubscriberRepository,
} from '../infrastructure/database/content-repository.ts';
import { makeCouponRepository } from '../infrastructure/database/coupon-repository.ts';
import { makeOrderEmailRepository } from '../infrastructure/database/order-email-repository.ts';
import { makeOrderRepository } from '../infrastructure/database/order-repository.ts';
import { makeProductRepository } from '../infrastructure/database/product-repository.ts';
import { makeSettingsRepository } from '../infrastructure/database/settings-repository.ts';
import { makeInventoryOutboxRepository } from '../infrastructure/database/inventory-outbox-repository.ts';
import { makeStockRepository } from '../infrastructure/database/stock-repository.ts';
import { makeBalcaoGateway } from '../infrastructure/inventory/balcao-gateway.ts';
import { makeWelcomeEmailRepository } from '../infrastructure/database/welcome-email-repository.ts';
import { makeFakeMailer } from '../infrastructure/email/fake-mailer.ts';
import { makeSmtpMailer } from '../infrastructure/email/smtp-mailer.ts';
import { makeGoogleGateway } from '../infrastructure/identity/google-gateway.ts';
import { makeFakePaymentGateway } from '../infrastructure/payment/fake-gateway.ts';
import { makeStoneGateway } from '../infrastructure/payment/stone-gateway.ts';
import { makeScryptHasher } from '../infrastructure/security/password-hasher.ts';
import { tokenGenerator } from '../infrastructure/security/token-generator.ts';
import { makeFakeShippingGateway } from '../infrastructure/shipping/fake-gateway.ts';
import { makeMelhorEnvioGateway } from '../infrastructure/shipping/melhor-envio-gateway.ts';
import { viaCep } from '../infrastructure/shipping/via-cep.ts';
import { makeLocalImageStorage } from '../infrastructure/storage/local-image-storage.ts';
import type { AppServices } from '../presentation/services.ts';

export interface ContainerOverrides {
  databasePath?: string;
  clock?: Clock;
  payments?: PaymentGateway;
  shipping?: ShippingGateway;
  passwords?: PasswordHasher;
  addresses?: AddressLookup;
  /** `null` simula uma loja sem o login com Google. */
  google?: GoogleGateway | null;
  /** Caixa da loja física; `null` desliga a ligação. */
  inventory?: InventoryGateway | null;
  mailer?: Mailer;
}

export interface Container {
  services: AppServices;
  uploadsDir: string;
  close(): void;
}

/** Único lugar que conhece as implementações concretas e as liga aos casos de uso. */
export function makeContainer(
  env: Env,
  logger: Logger,
  overrides: ContainerOverrides = {},
): Container {
  const clock = overrides.clock ?? (() => new Date());
  const tokens = tokenGenerator;
  const passwords = overrides.passwords ?? makeScryptHasher();
  const uploadsDir = join(env.DATA_DIR, 'uploads');

  const db = openDatabase(overrides.databasePath ?? join(env.DATA_DIR, 'sanmoove.db'));
  const products = makeProductRepository(db);
  const orders = makeOrderRepository(db);
  const coupons = makeCouponRepository(db);
  const settings = makeSettingsRepository(db);
  const accounts = makeAccountRepository(db);
  const mailer = overrides.mailer ?? makeMailer(env);
  const inventoryGateway =
    overrides.inventory === undefined ? makeInventory(env) : overrides.inventory;
  const outbox = makeInventoryOutboxRepository(db);
  // A fila só recebe mudanças enquanto a loja estiver ligada ao caixa.
  void outbox.setEnabled(inventoryGateway !== null);

  const fakePayments = env.PAYMENT_PROVIDER === 'fake' ? makeFakePaymentGateway() : null;
  const payments =
    overrides.payments ??
    fakePayments ??
    makeStoneGateway({ secretKey: env.STONE_SECRET_KEY ?? '' });
  const shipping = overrides.shipping ?? makeShipping(env);

  const paymentSync = makePaymentSync({ orders, payments, clock, logger });
  const openQuoteCart = makeQuoteCart({ products, coupons, settings, shipping, clock, logger });
  const quoteCart = env.SALES_OPEN ? openQuoteCart : salesClosed;
  const placeOrder = env.SALES_OPEN
    ? makePlaceOrder({
        orders,
        settings,
        payments,
        quoteCart: openQuoteCart,
        tokens,
        clock,
        logger,
      })
    : salesClosed;

  // O simulador de pagamento nunca vai para o ar, nem com a loja em modo vitrine.
  const simulatePayment =
    fakePayments && env.NODE_ENV !== 'production'
      ? async (gatewayId: string) => {
          fakePayments.markAsPaid(gatewayId);
          await paymentSync.handleNotification(gatewayId);
        }
      : null;

  return {
    uploadsDir,
    close: () => db.close(),
    services: {
      settings,
      addresses: overrides.addresses ?? viaCep,
      quoteCart,
      paymentSync,
      simulatePayment,
      images: makeLocalImageStorage(uploadsDir),
      catalog: makeCatalogService({ products, tokens, clock }),
      stock: makeStockService({ stock: makeStockRepository(db), tokens, clock }),
      inventorySync: makeInventorySync({ outbox, gateway: inventoryGateway, clock, logger }),
      placeOrder,
      orders: makeOrderService({ orders, products, tokens, clock }),
      orderEmails: makeOrderEmails({
        emails: makeOrderEmailRepository(db),
        orders,
        settings,
        mailer,
        publicUrl: env.PUBLIC_URL,
        clock,
        logger,
      }),
      welcomeEmails: makeWelcomeEmails({
        emails: makeWelcomeEmailRepository(db),
        accounts,
        settings,
        mailer,
        publicUrl: env.PUBLIC_URL,
        salesOpen: env.SALES_OPEN,
        clock,
        logger,
      }),
      coupons: makeCouponService({ coupons, tokens }),
      newsletter: makeNewsletterService({ subscribers: makeSubscriberRepository(db), clock }),
      content: makeContentService({ content: makeContentRepository(db), tokens, clock }),
      account: makeAccountService({
        accounts,
        google: overrides.google === undefined ? makeGoogle(env) : overrides.google,
        passwords,
        tokens,
        clock,
      }),
      access: makeAccessService({
        admins: makeAdminRepository(db),
        passwords,
        tokens,
        clock,
      }),
    },
  };
}

/** Vitrine: carrinho e pedido recusam qualquer pedido antes de tocar em frete ou pagamento. */
const salesClosed = (): Promise<never> =>
  Promise.reject(
    new DomainError(
      'conflict',
      'sales_closed',
      'As compras pelo site ainda não começaram. Fale com a SanMoove pelo WhatsApp.',
    ),
  );

function makeInventory({ BALCAO_URL, BALCAO_KEY }: Env): InventoryGateway | null {
  if (!BALCAO_URL || !BALCAO_KEY) return null;
  return makeBalcaoGateway({ baseUrl: BALCAO_URL, apiKey: BALCAO_KEY });
}

export function makeMailer(env: Env): Mailer {
  if (env.EMAIL_PROVIDER === 'fake') return makeFakeMailer(join(env.DATA_DIR, 'emails'));
  return makeSmtpMailer({
    host: env.SMTP_HOST ?? '',
    port: env.SMTP_PORT,
    user: env.SMTP_USER ?? '',
    password: env.SMTP_PASSWORD ?? '',
    from: env.EMAIL_FROM ?? '',
  });
}

function makeGoogle({ GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, PUBLIC_URL }: Env) {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return null;
  return makeGoogleGateway({
    clientId: GOOGLE_CLIENT_ID,
    clientSecret: GOOGLE_CLIENT_SECRET,
    callbackUrl: `${PUBLIC_URL.replace(/\/$/, '')}/api/account/google/callback`,
  });
}

function makeShipping(env: Env): ShippingGateway {
  if (env.SHIPPING_PROVIDER === 'fake') return makeFakeShippingGateway();
  return makeMelhorEnvioGateway({
    baseUrl: env.MELHOR_ENVIO_URL,
    token: env.MELHOR_ENVIO_TOKEN ?? '',
    contact: env.MELHOR_ENVIO_CONTACT ?? '',
  });
}
