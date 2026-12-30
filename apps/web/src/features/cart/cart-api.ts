import type { CartQuoteDto, CartQuoteInput } from '@sanmoove/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/api/http.ts';
import type { CartLine } from './cart-model.ts';
import { cartStore, postalCodeStore } from './cart-store.ts';

const EMPTY_QUOTE: CartQuoteDto = {
  items: [],
  unavailableVariantIds: [],
  subtotalCents: 0,
  discountCents: 0,
  coupon: null,
  shippingOptions: [],
  shippingError: null,
};

function useQuote(
  items: CartLine[],
  couponCode: string | null,
  postalCode: string | null,
  enabled = true,
) {
  const input: CartQuoteInput = {
    items,
    ...(couponCode && { couponCode }),
    ...(postalCode && { postalCode }),
  };
  return useQuery({
    queryKey: ['quote', input],
    queryFn: () =>
      items.length === 0
        ? EMPTY_QUOTE
        : request<CartQuoteDto>('/cart/quote', { method: 'POST', body: input }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

/** Cotação do carrinho inteiro, sempre com preços e estoque atuais da loja. */
export function useCartQuote() {
  const { lines, couponCode } = cartStore.use();
  return useQuote(lines, couponCode, postalCodeStore.use());
}

/** Frete de uma única peça, para a página do produto. */
export function useProductShipping(variantId: string | null, quantity: number) {
  const postalCode = postalCodeStore.use();
  const lines = variantId ? [{ variantId, quantity }] : [];
  return useQuote(lines, null, postalCode, variantId !== null && postalCode !== null);
}
