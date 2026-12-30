import { isValidCpf } from '../../domain/cpf.ts';
import { DomainError } from '../../domain/errors.ts';
import {
  paymentDeadline,
  transitionOrder,
  type Address,
  type Customer,
  type Order,
} from '../../domain/order.ts';
import { allowedInstallments } from '../../domain/store-settings.ts';
import {
  PaymentRejectedError,
  type ChargeResult,
  type Clock,
  type Logger,
  type PaymentGateway,
  type TokenGenerator,
} from '../ports/gateways.ts';
import type { OrderRepository, SettingsRepository } from '../ports/repositories.ts';
import type { CartLine, CartQuote, QuoteCart } from './quote-cart.ts';

const MIN_TOTAL_CENTS = 100;

export interface PlaceOrderCommand {
  checkoutId: string;
  accountId: string | null;
  items: CartLine[];
  couponCode?: string | undefined;
  customer: Customer;
  address: Address;
  shippingServiceId: string;
  payment:
    | { method: 'pix' | 'boleto' }
    | { method: 'credit_card'; cardToken: string; installments: number };
  expectedTotalCents: number;
}

interface Dependencies {
  orders: OrderRepository;
  settings: SettingsRepository;
  payments: PaymentGateway;
  quoteCart: QuoteCart;
  tokens: TokenGenerator;
  clock: Clock;
  logger: Logger;
}

const conflict = (code: string, message: string) => new DomainError('conflict', code, message);

function assertPurchasable(quote: CartQuote) {
  if (quote.unavailableVariantIds.length > 0) {
    throw conflict(
      'item_unavailable',
      'Uma peça do carrinho não está mais à venda. Revise o carrinho.',
    );
  }
  if (quote.coupon && !quote.coupon.applied) {
    throw conflict(
      'coupon_rejected',
      quote.coupon.message ?? 'O cupom não pode ser usado nesta compra.',
    );
  }
}

export function makePlaceOrder(dependencies: Dependencies) {
  const { orders, settings, payments, quoteCart, tokens, clock, logger } = dependencies;

  async function buildOrder(command: PlaceOrderCommand): Promise<Order> {
    const quote = await quoteCart({
      items: command.items,
      couponCode: command.couponCode,
      postalCode: command.address.postalCode,
    });
    assertPurchasable(quote);
    const shipping = quote.shippingOptions.find(
      ({ serviceId }) => serviceId === command.shippingServiceId,
    );
    if (!shipping) {
      throw conflict(
        'shipping_unavailable',
        quote.shippingError ?? 'Escolha de novo a forma de entrega.',
      );
    }

    const totalCents = quote.subtotalCents - quote.discountCents + shipping.priceCents;
    if (totalCents !== command.expectedTotalCents) {
      throw conflict(
        'total_changed',
        'Os valores mudaram desde que você abriu o carrinho. Confira o novo total.',
      );
    }
    if (totalCents < MIN_TOTAL_CENTS) {
      throw new DomainError('invalid', 'total_too_low', 'O valor mínimo do pedido é R$ 1,00.');
    }

    const installments =
      command.payment.method === 'credit_card' ? command.payment.installments : 1;
    if (installments > allowedInstallments(totalCents, await settings.get())) {
      throw new DomainError(
        'invalid',
        'invalid_installments',
        'Escolha um número menor de parcelas.',
      );
    }

    const now = clock();
    return {
      id: tokens.id(),
      code: tokens.orderCode(),
      accessToken: tokens.token(),
      checkoutId: command.checkoutId,
      accountId: command.accountId,
      status: 'awaiting_payment',
      customer: command.customer,
      address: command.address,
      items: quote.items.map(({ product, variant, quantity }) => ({
        variantId: variant.id,
        productName: product.name,
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        unitPriceCents: product.priceCents,
        quantity,
      })),
      subtotalCents: quote.subtotalCents,
      discountCents: quote.discountCents,
      couponCode: quote.coupon?.code ?? null,
      shipping,
      totalCents,
      payment: {
        method: command.payment.method,
        installments,
        gatewayId: null,
        pix: null,
        boleto: null,
      },
      trackingCode: null,
      attentionNote: null,
      paymentExpiresAt: paymentDeadline(command.payment.method, now),
      createdAt: now.toISOString(),
    };
  }

  async function rejectPayment(order: Order): Promise<never> {
    await orders.update(transitionOrder(order, 'canceled'), 'awaiting_payment', 'release');
    throw new DomainError(
      'invalid',
      'payment_rejected',
      'O pagamento não foi aprovado. Confira os dados ou escolha outra forma de pagamento.',
    );
  }

  /** Sem resposta do provedor não sabemos se houve cobrança: o pedido fica aberto até o aviso dele. */
  async function keepUnconfirmed(order: Order, error: unknown): Promise<Order> {
    logger.error({ err: error, orderCode: order.code }, 'Cobrança sem confirmação do provedor');
    const pending = {
      ...order,
      attentionNote:
        'Não recebemos a confirmação da cobrança. Confira este pedido no painel da Stone.',
    };
    await orders.update(pending, 'awaiting_payment');
    return pending;
  }

  async function settle(order: Order, charge: ChargeResult): Promise<Order> {
    const payment = {
      ...order.payment,
      gatewayId: charge.gatewayId,
      pix: charge.pix,
      boleto: charge.boleto,
    };
    if (charge.status === 'failed') return rejectPayment({ ...order, payment });
    const settled =
      charge.status === 'paid'
        ? transitionOrder(order, 'paid', { payment })
        : { ...order, payment };
    const saved = await orders.update(settled, 'awaiting_payment');
    // O aviso do provedor pode ter chegado antes desta gravação.
    return saved ? settled : ((await orders.findById(order.id)) ?? settled);
  }

  return async function placeOrder(command: PlaceOrderCommand): Promise<Order> {
    const existing = await orders.findByCheckoutId(command.checkoutId);
    if (existing) return existing;
    if (!isValidCpf(command.customer.cpf)) {
      throw new DomainError('invalid', 'invalid_cpf', 'O CPF informado não é válido.');
    }

    const order = await buildOrder(command);
    await orders.placeReservingStock(order);

    let charge: ChargeResult;
    try {
      const cardToken = command.payment.method === 'credit_card' ? command.payment.cardToken : null;
      charge = await payments.charge(order, cardToken);
    } catch (error) {
      if (!(error instanceof PaymentRejectedError)) return keepUnconfirmed(order, error);
      logger.warn({ err: error, orderCode: order.code }, 'Cobrança recusada');
      return rejectPayment(order);
    }
    return settle(order, charge);
  };
}

export type PlaceOrder = ReturnType<typeof makePlaceOrder>;
