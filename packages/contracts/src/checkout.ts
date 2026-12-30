import { z } from 'zod';
import { cents, email, postalCode } from './primitives.ts';

export const PAYMENT_METHODS = ['pix', 'credit_card', 'boleto'] as const;
export const ORDER_STATUSES = [
  'awaiting_payment',
  'paid',
  'preparing',
  'shipped',
  'delivered',
  'canceled',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  credit_card: 'Cartão de crédito',
  boleto: 'Boleto',
};
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'Aguardando pagamento',
  paid: 'Pagamento confirmado',
  preparing: 'Em separação',
  shipped: 'Enviado',
  delivered: 'Entregue',
  canceled: 'Cancelado',
};

/** Quem retira na loja ou recebe da própria loja não tem um pedido "enviado". */
const STATUS_LABELS_BY_SHIPPING: Record<ShippingKind, Partial<Record<OrderStatus, string>>> = {
  carrier: {},
  local_delivery: { shipped: 'Saiu para entrega' },
  pickup: { shipped: 'Pronto para retirada', delivered: 'Retirado' },
};
export const orderStatusLabel = (order: {
  status: OrderStatus;
  shipping: { kind: ShippingKind };
}) =>
  STATUS_LABELS_BY_SHIPPING[order.shipping.kind]?.[order.status] ??
  ORDER_STATUS_LABELS[order.status];

const cartLine = z.object({ variantId: z.uuid(), quantity: z.number().int().min(1).max(20) });
const cartLines = z
  .array(cartLine)
  .min(1, 'Seu carrinho está vazio')
  .max(50)
  .refine((lines) => new Set(lines.map((line) => line.variantId)).size === lines.length, {
    message: 'O carrinho tem itens repetidos',
  });
const couponCode = z.string().trim().toUpperCase().max(30);

export const cartQuoteInput = z.object({
  items: cartLines,
  couponCode: couponCode.optional(),
  postalCode: postalCode.optional(),
});
export type CartQuoteInput = z.input<typeof cartQuoteInput>;

export const BRAZILIAN_STATES = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;

const digits = (label: string, min: number, max = min) =>
  z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .pipe(z.string().min(min, `${label} incompleto`).max(max, `${label} inválido`));

export const customerInput = z.object({
  name: z
    .string()
    .trim()
    .max(64)
    .regex(/\S+\s+\S+/, 'Informe nome e sobrenome'),
  email,
  cpf: digits('CPF', 11),
  phone: digits('Telefone', 10, 11),
});
export const addressInput = z.object({
  postalCode,
  street: z.string().trim().min(2, 'Informe a rua').max(120),
  number: z.string().trim().min(1, 'Informe o número').max(10),
  complement: z.string().trim().max(60),
  district: z.string().trim().min(2, 'Informe o bairro').max(60),
  city: z.string().trim().min(2, 'Informe a cidade').max(60),
  state: z.enum(BRAZILIAN_STATES, 'Escolha o estado'),
});
export const paymentInput = z.discriminatedUnion('method', [
  z.object({ method: z.literal('pix') }),
  z.object({ method: z.literal('boleto') }),
  z.object({
    method: z.literal('credit_card'),
    cardToken: z.string().min(1),
    installments: z.number().int().min(1).max(12),
  }),
]);
export const placeOrderInput = z.object({
  /** Gerado pelo navegador; reenviar o mesmo valor nunca cria um segundo pedido. */
  checkoutId: z.uuid(),
  items: cartLines,
  couponCode: couponCode.optional(),
  customer: customerInput,
  address: addressInput,
  shippingServiceId: z.string().min(1, 'Escolha o frete'),
  payment: paymentInput,
  expectedTotalCents: cents,
});
export type PlaceOrderInput = z.input<typeof placeOrderInput>;
export type CustomerDto = z.output<typeof customerInput>;
export type AddressDto = z.output<typeof addressInput>;

export type ShippingKind = 'carrier' | 'local_delivery' | 'pickup';

export interface ShippingOptionDto {
  kind: ShippingKind;
  serviceId: string;
  carrier: string;
  label: string;
  priceCents: number;
  estimatedDays: number;
}
/** Rua e bairro vêm vazios em cidades com um único CEP. */
export interface LocatedAddressDto {
  city: string;
  state: string;
  street: string;
  district: string;
}
/** `address` é `null` quando o CEP não existe. */
export interface PostalCodeDto {
  address: LocatedAddressDto | null;
}
export interface CartItemDto {
  variantId: string;
  productSlug: string;
  productName: string;
  imageUrl: string | null;
  size: string;
  color: string;
  unitPriceCents: number;
  quantity: number;
  availableStock: number;
}
export interface CartQuoteDto {
  items: CartItemDto[];
  unavailableVariantIds: string[];
  subtotalCents: number;
  discountCents: number;
  coupon: { code: string; applied: boolean; message: string | null } | null;
  shippingOptions: ShippingOptionDto[];
  shippingError: string | null;
}
export interface OrderItemDto {
  variantId: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  unitPriceCents: number;
  quantity: number;
}
export interface OrderPaymentDto {
  method: PaymentMethod;
  installments: number;
  pix: { qrCode: string; qrCodeUrl: string | null } | null;
  boleto: { line: string; url: string | null } | null;
}
export interface OrderDto {
  code: string;
  status: OrderStatus;
  items: OrderItemDto[];
  subtotalCents: number;
  discountCents: number;
  couponCode: string | null;
  shipping: ShippingOptionDto;
  totalCents: number;
  payment: OrderPaymentDto;
  trackingCode: string | null;
  paymentExpiresAt: string;
  createdAt: string;
}
export interface PlacedOrderDto {
  order: OrderDto;
  accessToken: string;
}
export interface AdminOrderDto extends OrderDto {
  id: string;
  customer: CustomerDto;
  address: AddressDto;
  attentionNote: string | null;
}

export const ORDER_EMAIL_LABELS = {
  received: 'Pedido recebido, falta pagar',
  paid: 'Pedido e pagamento confirmados',
  preparing: 'Separação iniciada',
  shipped: 'Pedido a caminho ou pronto para retirada',
} as const;
export type OrderEmailKind = keyof typeof ORDER_EMAIL_LABELS;
export interface AdminOrderDetailDto extends AdminOrderDto {
  /** Avisos ao cliente. Sem `sentAt` nem `failedReason`, ainda está na fila. */
  emails: { kind: OrderEmailKind; sentAt: string | null; failedReason: string | null }[];
}

export const orderQuery = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});
export const orderTransitionInput = z.discriminatedUnion('status', [
  z.object({ status: z.literal('shipped'), trackingCode: z.string().trim().max(60) }),
  z.object({ status: z.literal('preparing') }),
  z.object({ status: z.literal('delivered') }),
  z.object({ status: z.literal('canceled') }),
]);
export type OrderTransitionInput = z.input<typeof orderTransitionInput>;
