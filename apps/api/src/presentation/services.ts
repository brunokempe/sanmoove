import type { AccessService } from '../application/access/access-service.ts';
import type { AccountService } from '../application/account/account-service.ts';
import type { CatalogService } from '../application/catalog/catalog-service.ts';
import type { InventorySync } from '../application/catalog/inventory-sync.ts';
import type { StockService } from '../application/catalog/stock-service.ts';
import type { PaymentSync } from '../application/checkout/payment-sync.ts';
import type { PlaceOrder } from '../application/checkout/place-order.ts';
import type { QuoteCart } from '../application/checkout/quote-cart.ts';
import type { ContentService } from '../application/content/content-service.ts';
import type { CouponService } from '../application/marketing/coupon-service.ts';
import type { NewsletterService } from '../application/marketing/newsletter-service.ts';
import type { WelcomeEmails } from '../application/account/welcome-emails.ts';
import type { OrderEmails } from '../application/orders/order-emails.ts';
import type { OrderService } from '../application/orders/order-service.ts';
import type { AddressLookup, ImageStorage } from '../application/ports/gateways.ts';
import type { SettingsRepository } from '../application/ports/repositories.ts';

/** Tudo o que a camada HTTP usa da aplicação. Quem monta é o `main`. */
export interface AppServices {
  access: AccessService;
  account: AccountService;
  catalog: CatalogService;
  content: ContentService;
  coupons: CouponService;
  addresses: AddressLookup;
  images: ImageStorage;
  newsletter: NewsletterService;
  orders: OrderService;
  paymentSync: PaymentSync;
  placeOrder: PlaceOrder;
  quoteCart: QuoteCart;
  settings: SettingsRepository;
  stock: StockService;
  inventorySync: InventorySync;
  orderEmails: OrderEmails;
  welcomeEmails: WelcomeEmails;
  /** Só existe com o simulador; em produção vale `null` e a rota não é criada. */
  simulatePayment: ((gatewayId: string) => Promise<void>) | null;
}
