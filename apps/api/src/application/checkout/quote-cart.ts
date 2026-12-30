import { couponDiscount, couponRejection } from '../../domain/coupon.ts';
import { orderSubtotal } from '../../domain/order.ts';
import {
  applyShippingRules,
  localShippingOptions,
  type ShippingOption,
} from '../../domain/shipping.ts';
import type { Clock, Logger, ShippingGateway } from '../ports/gateways.ts';
import type {
  CouponRepository,
  ProductRepository,
  SettingsRepository,
  VariantWithProduct,
} from '../ports/repositories.ts';

export interface CartLine {
  variantId: string;
  quantity: number;
}

export interface CartQuoteRequest {
  items: CartLine[];
  couponCode?: string | undefined;
  postalCode?: string | undefined;
}

export interface QuotedItem extends VariantWithProduct {
  quantity: number;
}

export interface CartQuote {
  items: QuotedItem[];
  unavailableVariantIds: string[];
  subtotalCents: number;
  discountCents: number;
  coupon: { code: string; applied: boolean; message: string | null } | null;
  shippingOptions: ShippingOption[];
  shippingError: string | null;
}

interface Dependencies {
  products: ProductRepository;
  coupons: CouponRepository;
  settings: SettingsRepository;
  shipping: ShippingGateway;
  clock: Clock;
  logger: Logger;
}

/** Calcula o carrinho com os preços e o estoque do banco; nada que vem do navegador define valores. */
export function makeQuoteCart({
  products,
  coupons,
  settings,
  shipping,
  clock,
  logger,
}: Dependencies) {
  async function evaluateCoupon(code: string | undefined, subtotalCents: number) {
    if (!code) return { coupon: null, discountCents: 0 };
    const coupon = await coupons.findByCode(code);
    const message = coupon
      ? couponRejection(coupon, subtotalCents, clock())
      : 'Não encontramos esse cupom. Confira se digitou certo.';
    const applied = coupon !== null && message === null;
    return {
      coupon: { code, applied, message },
      discountCents: applied ? couponDiscount(coupon, subtotalCents) : 0,
    };
  }

  async function quoteShipping(
    items: QuotedItem[],
    to: string | undefined,
    merchandiseCents: number,
  ) {
    if (!to || items.length === 0) return { shippingOptions: [], shippingError: null };
    const store = await settings.get();
    const localOptions = localShippingOptions(to, store);
    if (localOptions) return { shippingOptions: localOptions, shippingError: null };
    const parcels = items.map(({ product, variant, quantity }) => ({
      id: variant.id,
      quantity,
      unitPriceCents: product.priceCents,
      weightGrams: product.weightGrams,
      heightCm: product.heightCm,
      widthCm: product.widthCm,
      lengthCm: product.lengthCm,
    }));
    try {
      const options = await shipping.quote({ from: store.originPostalCode, to, parcels });
      return {
        shippingOptions: applyShippingRules(options, merchandiseCents, store),
        shippingError: options.length === 0 ? 'Nenhuma entrega disponível para esse CEP.' : null,
      };
    } catch (error) {
      logger.error({ err: error }, 'Falha ao cotar frete');
      return {
        shippingOptions: [],
        shippingError: 'Não conseguimos calcular o frete agora. Tente de novo em instantes.',
      };
    }
  }

  return async function quoteCart({
    items,
    couponCode,
    postalCode,
  }: CartQuoteRequest): Promise<CartQuote> {
    const variants = await products.findVariants(items.map(({ variantId }) => variantId));
    const onSale = new Map(
      variants.filter(({ product }) => product.active).map((entry) => [entry.variant.id, entry]),
    );
    const quoted = items.flatMap(({ variantId, quantity }) => {
      const entry = onSale.get(variantId);
      return entry ? [{ ...entry, quantity }] : [];
    });
    const subtotalCents = orderSubtotal(
      quoted.map(({ product, quantity }) => ({ unitPriceCents: product.priceCents, quantity })),
    );
    const { coupon, discountCents } = await evaluateCoupon(couponCode, subtotalCents);
    const shippingQuote = await quoteShipping(quoted, postalCode, subtotalCents - discountCents);
    return {
      items: quoted,
      unavailableVariantIds: items
        .map(({ variantId }) => variantId)
        .filter((id) => !onSale.has(id)),
      subtotalCents,
      discountCents,
      coupon,
      ...shippingQuote,
    };
  };
}

export type QuoteCart = ReturnType<typeof makeQuoteCart>;
