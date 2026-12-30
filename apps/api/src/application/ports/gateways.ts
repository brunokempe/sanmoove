import type { GoogleIdentity } from '../../domain/account.ts';
import type { Order, OrderPayment } from '../../domain/order.ts';
import type { ShippingOption } from '../../domain/shipping.ts';

export type PaymentStatus = 'pending' | 'paid' | 'failed';

export interface ChargeResult {
  gatewayId: string;
  status: PaymentStatus;
  pix: OrderPayment['pix'];
  boleto: OrderPayment['boleto'];
}

/** O provedor recusou a cobrança: é seguro cancelar o pedido e tentar de novo. */
export class PaymentRejectedError extends Error {}

export interface PaymentGateway {
  /** Lança `PaymentRejectedError` na recusa; qualquer outro erro significa resultado desconhecido. */
  charge(order: Order, cardToken: string | null): Promise<ChargeResult>;
  fetchPayment(gatewayId: string): Promise<{ orderCode: string; status: PaymentStatus }>;
}

export interface Parcel {
  id: string;
  quantity: number;
  unitPriceCents: number;
  weightGrams: number;
  heightCm: number;
  widthCm: number;
  lengthCm: number;
}

export interface ShippingGateway {
  quote(request: { from: string; to: string; parcels: Parcel[] }): Promise<ShippingOption[]>;
}

/** Segredos de uma tentativa de login, usados para reconhecer a resposta do Google. */
export interface GoogleHandshake {
  state: string;
  nonce: string;
  codeVerifier: string;
}

export interface GoogleGateway {
  authorizationUrl(handshake: GoogleHandshake): string;
  /** Lança erro se a resposta não for desta tentativa ou se o e-mail não for verificado. */
  fetchIdentity(code: string, handshake: GoogleHandshake): Promise<GoogleIdentity>;
}

export interface LocatedAddress {
  city: string;
  state: string;
  street: string;
  district: string;
}

export interface AddressLookup {
  /** `null` quando o CEP não existe; lança erro se o serviço estiver fora do ar. */
  find(postalCode: string): Promise<LocatedAddress | null>;
}

/** Endereço da logo dentro do HTML (`cid:`); quem envia o e-mail anexa a imagem. */
export const EMAIL_LOGO_CID = 'logo@sanmoove';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Para onde vai a resposta do cliente; `null` usa o próprio remetente. */
  replyTo: string | null;
}

export interface Mailer {
  /** Lança erro se o provedor não aceitar a mensagem. */
  send(message: EmailMessage): Promise<void>;
}

export interface ImageStorage {
  /** Retorna o endereço público da imagem. Lança erro de negócio se o formato não for aceito. */
  save(content: Buffer): Promise<string>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export interface TokenGenerator {
  id(): string;
  orderCode(): string;
  token(): string;
  hash(token: string): string;
}

export type Clock = () => Date;

export interface Logger {
  error(details: object, message: string): void;
  warn(details: object, message: string): void;
}

/** O caixa da loja física recusou o movimento (SKU que não existe lá, por exemplo). */
export class InventoryRejectedError extends Error {}

export interface InventoryProduct {
  name: string;
  priceCents: number;
  variants: { sku: string; size: string; color: string; stock: number }[];
}

/** Estoque do caixa da loja física (Balcão), que passa a ser o saldo de referência. */
export interface InventoryGateway {
  /**
   * Avisa uma mudança de saldo. Lança `InventoryRejectedError` se o caixa recusar; qualquer outro
   * erro quer dizer "tente de novo depois". Repetir a mesma chave não muda o saldo duas vezes.
   */
  pushMovement(movement: {
    idempotencyKey: string;
    sku: string;
    change: number;
  }): Promise<{ stock: number; shortfall: number }>;
  fetchStock(): Promise<{ sku: string; stock: number }[]>;
  /**
   * Cadastra no caixa uma peça criada no site. SKUs que já existem lá não mudam, então repetir é
   * seguro. Lança `InventoryRejectedError` se o caixa recusar o cadastro.
   */
  publishProduct(product: InventoryProduct): Promise<void>;
}
