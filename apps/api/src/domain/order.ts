import { DomainError } from './errors.ts';
import type { ShippingOption } from './shipping.ts';

export type OrderStatus =
  'awaiting_payment' | 'paid' | 'preparing' | 'shipped' | 'delivered' | 'canceled';
/** Etapas que geram e-mail para quem comprou; `received` é o pedido feito e ainda não pago. */
export type OrderEmailKind = 'received' | 'paid' | 'preparing' | 'shipped';
export type PaymentMethod = 'pix' | 'credit_card' | 'boleto';

export interface Customer {
  name: string;
  email: string;
  cpf: string;
  phone: string;
}

export interface Address {
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
}

export interface OrderItem {
  variantId: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  unitPriceCents: number;
  quantity: number;
}

export interface OrderPayment {
  method: PaymentMethod;
  installments: number;
  /** Identificador no provedor; `null` até a cobrança ser confirmada. */
  gatewayId: string | null;
  pix: { qrCode: string; qrCodeUrl: string | null } | null;
  boleto: { line: string; url: string | null } | null;
}

export interface Order {
  id: string;
  code: string;
  accessToken: string;
  checkoutId: string;
  /** Conta de quem comprou; `null` em compras sem cadastro. */
  accountId: string | null;
  status: OrderStatus;
  customer: Customer;
  address: Address;
  items: OrderItem[];
  subtotalCents: number;
  discountCents: number;
  couponCode: string | null;
  shipping: ShippingOption;
  totalCents: number;
  payment: OrderPayment;
  trackingCode: string | null;
  attentionNote: string | null;
  paymentExpiresAt: string;
  createdAt: string;
}

/** Cancelado → pago existe porque um Pix ou boleto pode ser pago depois que a reserva venceu. */
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  awaiting_payment: ['paid', 'canceled'],
  paid: ['preparing', 'shipped', 'canceled'],
  preparing: ['shipped', 'canceled'],
  shipped: ['delivered'],
  delivered: [],
  canceled: ['paid'],
};

export function transitionOrder(
  order: Order,
  status: OrderStatus,
  changes: Partial<Order> = {},
): Order {
  if (!TRANSITIONS[order.status].includes(status)) {
    throw new DomainError(
      'conflict',
      'invalid_transition',
      'O pedido não pode passar para essa situação.',
    );
  }
  return { ...order, ...changes, status };
}

export const orderSubtotal = (items: Pick<OrderItem, 'unitPriceCents' | 'quantity'>[]) =>
  items.reduce((total, item) => total + item.unitPriceCents * item.quantity, 0);

const HOUR = 3_600_000;

/** O boleto vence em 3 dias e pode levar mais 3 para compensar (fins de semana). */
const PAYMENT_WINDOW_HOURS: Record<PaymentMethod, number> = {
  pix: 1,
  credit_card: 1,
  boleto: 6 * 24,
};
export const BOLETO_DUE_HOURS = 3 * 24;

export const paymentDeadline = (method: PaymentMethod, now: Date) =>
  new Date(now.getTime() + PAYMENT_WINDOW_HOURS[method] * HOUR).toISOString();
