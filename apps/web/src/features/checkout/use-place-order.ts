import type {
  CartQuoteDto,
  PlacedOrderDto,
  PlaceOrderInput,
  PublicStoreDto,
} from '@sanmoove/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { ApiError, request } from '../../shared/api/http.ts';
import { useAccount } from '../account/account-api.ts';
import { cartStore } from '../cart/cart-store.ts';
import { rememberOrder } from '../orders/orders-api.ts';
import { tokenizeCard } from './card-tokenizer.ts';
import type { ValidCheckout } from './checkout-form.ts';

interface Submission {
  checkout: ValidCheckout;
  quote: CartQuoteDto;
  totalCents: number;
}

const INCONCLUSIVE_CODES = ['duplicated_checkout', 'rate_limited'];

/** A API respondeu e recusou: aquela tentativa acabou. Sem resposta, o pedido pode ter sido criado. */
const isDefinitiveRefusal = (error: unknown) =>
  error instanceof ApiError &&
  error.status >= 400 &&
  error.status < 500 &&
  !INCONCLUSIVE_CODES.includes(error.code);

export function usePlaceOrder(paymentConfig: PublicStoreDto['payment']) {
  const queryClient = useQueryClient();
  const isGuest = !useAccount().data?.account;
  // Repetir o envio com o mesmo identificador nunca gera dois pedidos; ele só muda após uma recusa.
  const checkoutId = useRef(crypto.randomUUID());

  async function buildPayment(checkout: ValidCheckout): Promise<PlaceOrderInput['payment']> {
    if (checkout.method !== 'credit_card') return { method: checkout.method };
    return {
      method: 'credit_card',
      installments: checkout.installments,
      cardToken: await tokenizeCard(checkout.card, paymentConfig),
    };
  }

  return useMutation({
    async mutationFn({ checkout, quote, totalCents }: Submission) {
      const body: PlaceOrderInput = {
        checkoutId: checkoutId.current,
        items: quote.items.map(({ variantId, quantity }) => ({ variantId, quantity })),
        ...(quote.coupon?.applied && { couponCode: quote.coupon.code }),
        customer: checkout.customer,
        address: checkout.address,
        shippingServiceId: checkout.shippingServiceId,
        payment: await buildPayment(checkout),
        expectedTotalCents: totalCents,
      };
      return request<PlacedOrderDto>('/orders', { method: 'POST', body });
    },
    onSuccess({ order, accessToken }) {
      // Quem tem conta encontra o pedido nela; em aparelho compartilhado, nada fica para trás.
      if (isGuest) rememberOrder({ code: order.code, accessToken, createdAt: order.createdAt });
      // A compra muda o estoque das peças e a lista de pedidos da conta.
      void queryClient.invalidateQueries();
      cartStore.set(() => ({ lines: [], couponCode: null }));
    },
    onError(error) {
      if (isDefinitiveRefusal(error)) checkoutId.current = crypto.randomUUID();
      void queryClient.invalidateQueries({ queryKey: ['quote'] });
    },
  });
}
