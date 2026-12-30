import type {
  AdminOrderDetailDto,
  AdminOrderDto,
  CartQuoteDto,
  LastDeliveryDto,
  OrderDto,
  PlacedOrderDto,
} from '@sanmoove/contracts';
import type { CartQuote } from '../../application/checkout/quote-cart.ts';
import type { OrderEmail } from '../../application/ports/repositories.ts';
import type { Order } from '../../domain/order.ts';

/** O que o comprador vê: sem dados pessoais, anotações internas nem identificadores do provedor. */
export function toOrderDto(order: Order): OrderDto {
  const { method, installments, pix, boleto } = order.payment;
  return {
    code: order.code,
    status: order.status,
    items: order.items,
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    couponCode: order.couponCode,
    shipping: order.shipping,
    totalCents: order.totalCents,
    payment: { method, installments, pix, boleto },
    trackingCode: order.trackingCode,
    paymentExpiresAt: order.paymentExpiresAt,
    createdAt: order.createdAt,
  };
}

export const toPlacedOrderDto = (order: Order): PlacedOrderDto => ({
  order: toOrderDto(order),
  accessToken: order.accessToken,
});

export const toLastDelivery = (order: Order | undefined): LastDeliveryDto => ({
  lastDelivery: order
    ? { customer: order.customer, address: order.address as AdminOrderDto['address'] }
    : null,
});

export const toAdminOrderDto = (order: Order): AdminOrderDto => ({
  ...toOrderDto(order),
  id: order.id,
  customer: order.customer,
  address: order.address as AdminOrderDto['address'],
  attentionNote: order.attentionNote,
});

export const toAdminOrderDetailDto = (order: Order, emails: OrderEmail[]): AdminOrderDetailDto => ({
  ...toAdminOrderDto(order),
  emails: emails.map(({ kind, sentAt, failedReason }) => ({ kind, sentAt, failedReason })),
});

export const toCartQuoteDto = (quote: CartQuote): CartQuoteDto => ({
  ...quote,
  items: quote.items.map(({ product, variant, quantity }) => ({
    variantId: variant.id,
    productSlug: product.slug,
    productName: product.name,
    imageUrl: product.images[0]?.url ?? null,
    size: variant.size,
    color: variant.color,
    unitPriceCents: product.priceCents,
    quantity,
    availableStock: variant.stock,
  })),
});
