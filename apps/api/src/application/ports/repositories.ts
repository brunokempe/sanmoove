import type { Account } from '../../domain/account.ts';
import type { Page, Post, Subscriber } from '../../domain/content.ts';
import type { Coupon } from '../../domain/coupon.ts';
import type { Order, OrderEmailKind, OrderStatus } from '../../domain/order.ts';
import type { Audience, Product, ProductLine, Variant } from '../../domain/product.ts';
import type { StockItem, StockMovement, StockMovementKind } from '../../domain/stock.ts';
import type { StoreSettings } from '../../domain/store-settings.ts';
import type { InventoryProduct } from './gateways.ts';

export interface ProductFilter {
  search?: string | undefined;
  line?: ProductLine | undefined;
  audience?: Audience[] | undefined;
  size?: string[] | undefined;
  color?: string[] | undefined;
  minPriceCents?: number | undefined;
  maxPriceCents?: number | undefined;
  onSale?: boolean | undefined;
  featured?: boolean | undefined;
  includeInactive?: boolean | undefined;
  sort: 'relevance' | 'newest' | 'price-asc' | 'price-desc';
  page: number;
  pageSize: number;
}

export interface Facet {
  value: string;
  count: number;
}

export interface ProductPage {
  items: Product[];
  total: number;
  facets: { sizes: Facet[]; colors: (Facet & { hex: string })[]; audiences: Facet[] };
}

export interface VariantWithProduct {
  product: Product;
  variant: Variant;
}

/** `loadedStock` é o estoque que a pessoa via ao editar; só a diferença é aplicada. */
export type ProductDraft = Omit<Product, 'variants'> & {
  variants: (Variant & { loadedStock?: number | undefined })[];
};

export interface ProductRepository {
  search(filter: ProductFilter): Promise<ProductPage>;
  findById(id: string): Promise<Product | null>;
  findBySlug(slug: string): Promise<Product | null>;
  findVariants(variantIds: string[]): Promise<VariantWithProduct[]>;
  findLowStock(threshold: number): Promise<VariantWithProduct[]>;
  /** Lança conflito se o endereço (slug) ou um SKU já pertencer a outra peça. */
  save(product: ProductDraft): Promise<void>;
  delete(id: string): Promise<boolean>;
}

export interface StockFilter {
  search?: string | undefined;
  lowOnly?: boolean | undefined;
  lowStockThreshold: number;
  page: number;
  pageSize: number;
}

export interface MovementFilter {
  variantId?: string | undefined;
  page: number;
  pageSize: number;
}

export interface StockBatch {
  id: string;
  kind: StockMovementKind;
  note: string;
  author: string;
  createdAt: string;
  items: { movementId: string; variantId: string; quantity: number }[];
}

export interface StockRepository {
  /** Variações em ordem de peça; a busca vale para nome e SKU. */
  list(filter: StockFilter): Promise<{ items: StockItem[]; total: number }>;
  /**
   * Em uma única transação, lê o saldo atual de cada variação, aplica a diferença que
   * `change` calcular e registra no histórico. Se uma linha falhar, nada é gravado.
   */
  apply(
    batch: StockBatch,
    change: (item: StockItem, quantity: number) => number,
  ): Promise<StockMovement[]>;
  /** Mais recentes primeiro. */
  listMovements(filter: MovementFilter): Promise<{ items: StockMovement[]; total: number }>;
}

export interface OutboxEntry {
  id: number;
  idempotencyKey: string;
  sku: string;
  change: number;
  createdAt: string;
  attempts: number;
  failedReason: string | null;
}

export interface UnpublishedProduct extends InventoryProduct {
  /** Os que faltam no caixa; `variants` traz todos, para ele achar a peça certa. */
  missingSkus: string[];
}

/** Fila de mudanças de estoque a enviar para o caixa da loja física. */
export interface InventoryOutboxRepository {
  setEnabled(enabled: boolean): Promise<void>;
  /** Na ordem em que aconteceram; não inclui as recusadas. */
  pending(limit: number): Promise<OutboxEntry[]>;
  markSent(id: number): Promise<void>;
  markAttempt(id: number): Promise<void>;
  markFailed(id: number, reason: string): Promise<void>;
  /**
   * Copia o saldo do caixa para as variações de mesmo SKU, sem voltar para a fila. SKUs com
   * mudança ainda na fila (enviando ou recusada) ficam como estão. Retorna quantos mudaram.
   */
  applyRemoteStock(stock: { sku: string; stock: number }[], now: Date): Promise<number>;
  /**
   * Peças ativas com algum SKU que o caixa ainda não tem, com o saldo deste momento. Peças com
   * mudança a enviar ficam para a próxima rodada. `lastEntryId` marca até onde da fila esse saldo
   * já conta.
   */
  unpublished(
    remoteSkus: string[],
  ): Promise<{ products: UnpublishedProduct[]; lastEntryId: number }>;
  /** Tira da fila o que já foi junto no saldo inicial da peça publicada. */
  markPublished(skus: string[], lastEntryId: number): Promise<void>;
  status(): Promise<{
    enabled: boolean;
    pendingCount: number;
    failed: OutboxEntry[];
    lastPullAt: string | null;
  }>;
  /** Volta as recusadas para a fila, depois de alguém corrigir o cadastro. */
  retryFailed(): Promise<number>;
  discard(id: number): Promise<boolean>;
}

export interface OrderFilter {
  status?: OrderStatus | undefined;
  page: number;
  pageSize: number;
}

export interface OrderRepository {
  /**
   * Grava o pedido, baixa o estoque e conta o uso do cupom em uma única operação.
   * Lança conflito se faltar estoque ou se o cupom se esgotar.
   */
  placeReservingStock(order: Order): Promise<void>;
  /**
   * Salva somente se a situação no banco ainda for `expectedStatus`; retorna se salvou.
   * `stock` devolve (`release`) ou baixa de novo (`reserve`) as peças na mesma operação.
   */
  update(
    order: Order,
    expectedStatus: OrderStatus,
    stock?: 'release' | 'reserve',
  ): Promise<boolean>;
  findById(id: string): Promise<Order | null>;
  findByCode(code: string): Promise<Order | null>;
  findByCheckoutId(checkoutId: string): Promise<Order | null>;
  /** Mais recentes primeiro. */
  listByAccount(accountId: string): Promise<Order[]>;
  findExpired(now: Date): Promise<Order[]>;
  list(filter: OrderFilter): Promise<{ items: Order[]; total: number }>;
  summary(since: Date): Promise<{
    toPrepare: number;
    preparing: number;
    awaitingPayment: number;
    paidCents: number;
  }>;
}

export interface QueuedEmail {
  id: number;
  attempts: number;
}

/** Avisos a enviar. Quem os coloca na fila é o banco, junto com o que os causou. */
export interface EmailQueue<Entry extends QueuedEmail> {
  /** Na ordem em que aconteceram, sem os que ainda esperam uma nova tentativa. */
  due(now: Date, limit: number): Promise<Entry[]>;
  markSent(id: number, now: Date): Promise<void>;
  retryLater(id: number, nextAttemptAt: Date): Promise<void>;
  giveUp(id: number, reason: string): Promise<void>;
  /** O aviso perdeu o sentido, como o de um pedido cancelado. */
  discard(id: number): Promise<void>;
}

export interface OrderEmail extends QueuedEmail {
  orderId: string;
  kind: OrderEmailKind;
  sentAt: string | null;
  failedReason: string | null;
}

export interface OrderEmailRepository extends EmailQueue<OrderEmail> {
  listByOrder(orderId: string): Promise<OrderEmail[]>;
}

export type WelcomeEmailRepository = EmailQueue<QueuedEmail & { accountId: string }>;

export interface CouponRepository {
  list(): Promise<Coupon[]>;
  findById(id: string): Promise<Coupon | null>;
  findByCode(code: string): Promise<Coupon | null>;
  save(coupon: Coupon): Promise<void>;
  delete(id: string): Promise<boolean>;
}

export interface ContentRepository {
  listPages(): Promise<Page[]>;
  findPage(slug: string): Promise<Page | null>;
  savePage(page: Page): Promise<void>;
  listPosts(onlyPublished: boolean): Promise<Post[]>;
  findPostById(id: string): Promise<Post | null>;
  findPostBySlug(slug: string): Promise<Post | null>;
  savePost(post: Post): Promise<void>;
  deletePost(id: string): Promise<boolean>;
}

export interface SubscriberRepository {
  add(subscriber: Subscriber): Promise<void>;
  list(): Promise<Subscriber[]>;
  remove(email: string): Promise<boolean>;
}

export interface SettingsRepository {
  get(): Promise<StoreSettings>;
  save(settings: StoreSettings): Promise<void>;
}

export interface AccountRepository {
  findById(id: string): Promise<Account | null>;
  findByEmail(email: string): Promise<Account | null>;
  findByGoogleId(googleId: string): Promise<Account | null>;
  /** Lança conflito se o e-mail já pertencer a outra conta. */
  save(account: Account): Promise<void>;
  delete(id: string): Promise<void>;
  createSession(session: {
    tokenHash: string;
    accountId: string;
    expiresAt: string;
  }): Promise<void>;
  findBySession(tokenHash: string, now: Date): Promise<Account | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteAllSessions(accountId: string): Promise<void>;
}

export interface AdminRepository {
  findByEmail(email: string): Promise<{ email: string; passwordHash: string } | null>;
  save(admin: { email: string; passwordHash: string }): Promise<void>;
  createSession(session: { tokenHash: string; email: string; expiresAt: string }): Promise<void>;
  findSession(tokenHash: string, now: Date): Promise<{ email: string } | null>;
  deleteSession(tokenHash: string): Promise<void>;
}
