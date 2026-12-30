import type { CartQuoteDto, PaymentMethod, PublicStoreDto } from '@sanmoove/contracts';
import { Alert, Button, Spinner } from '@sanmoove/ui-kit';
import { useEffect, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useForm } from '../../shared/lib/use-form.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import { useCartQuote } from '../cart/cart-api.ts';
import { postalCodeStore } from '../cart/cart-store.ts';
import { OrderSummary } from '../cart/OrderSummary.tsx';
import { isPurchasable } from '../cart/quote-status.ts';
import { orderPath } from '../orders/orders-api.ts';
import { useStore } from '../store/store-api.ts';
import { checkoutSchema, initialCheckout, type KnownBuyer } from './checkout-form.ts';
import styles from './checkout.module.css';
import { AddressSection, CustomerSection, ShippingSection } from './DeliverySections.tsx';
import { PaymentSection } from './PaymentSection.tsx';
import { useKnownBuyer } from './use-known-buyer.ts';
import { usePlaceOrder } from './use-place-order.ts';

const SUBMIT_LABELS: Record<PaymentMethod, string> = {
  pix: 'Gerar Pix',
  credit_card: 'Pagar com cartão',
  boleto: 'Gerar boleto',
};

export function CheckoutPage() {
  usePageTitle('Finalizar compra');
  const store = useStore();
  const quote = useCartQuote();
  const buyer = useKnownBuyer();
  if (!buyer) return <Spinner />;
  return (
    <QueryView query={store}>
      {(storeData) => (
        <QueryView query={quote}>
          {(quoteData) => (
            <CheckoutForm
              buyer={buyer}
              store={storeData}
              quote={quoteData}
              isQuoting={quote.isFetching}
            />
          )}
        </QueryView>
      )}
    </QueryView>
  );
}

interface CheckoutFormProps {
  buyer: KnownBuyer;
  store: PublicStoreDto;
  quote: CartQuoteDto;
  isQuoting: boolean;
}

function CheckoutForm({ buyer, store, quote, isQuoting }: CheckoutFormProps) {
  const navigate = useNavigate();
  const form = useForm(checkoutSchema, initialCheckout(postalCodeStore.get(), buyer));
  const placeOrder = usePlaceOrder(store.payment);

  // O endereço da última compra também precisa valer para o cálculo do frete.
  const { postalCode } = form.values.address;
  useEffect(() => {
    if (postalCode.length === 8) postalCodeStore.set(() => postalCode);
  }, [postalCode]);

  const shipping = quote.shippingOptions.find(
    ({ serviceId }) => serviceId === form.values.shippingServiceId,
  );
  const totalCents = quote.subtotalCents - quote.discountCents + (shipping?.priceCents ?? 0);
  const isSubmitting = placeOrder.isPending || placeOrder.isSuccess;
  // O carrinho explica qual peça acabou e deixa ajustar.
  if (!isPurchasable(quote) && !isSubmitting) return <Navigate to="/carrinho" replace />;

  function submit(event: FormEvent) {
    event.preventDefault();
    const checkout = form.validate();
    if (!checkout || !shipping) return;
    placeOrder.mutate(
      { checkout, quote, totalCents },
      {
        onSuccess: ({ order, accessToken }) =>
          navigate(orderPath(order.code, accessToken), { replace: true }),
        onError: form.showError,
      },
    );
  }

  const section = { values: form.values, errors: form.errors, onChange: form.set };
  return (
    <form className={styles.page} onSubmit={submit} noValidate>
      <div className={styles.sections}>
        <h1>Finalizar compra</h1>
        {!buyer.account && (
          <p>
            Já tem conta? <Link to="/entrar?voltar=/finalizar">Entre</Link> para preencher mais
            rápido, ou continue sem cadastro.
          </p>
        )}
        <CustomerSection {...section} />
        <AddressSection {...section} />
        <ShippingSection {...section} quote={quote} isQuoting={isQuoting} />
        <PaymentSection {...section} store={store} totalCents={totalCents} />
      </div>
      <OrderSummary
        subtotalCents={quote.subtotalCents}
        discountCents={quote.discountCents}
        shippingCents={shipping?.priceCents ?? null}
      >
        {form.message && <Alert tone="danger">{form.message}</Alert>}
        <Button type="submit" fullWidth loading={isSubmitting} disabled={isQuoting}>
          {SUBMIT_LABELS[form.values.method]}
        </Button>
      </OrderSummary>
    </form>
  );
}
