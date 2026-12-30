import type { CartItemDto, CartQuoteDto } from '@sanmoove/contracts';
import {
  Alert,
  Button,
  buttonClassName,
  Card,
  EmptyState,
  formatMoney,
  QuantityStepper,
} from '@sanmoove/ui-kit';
import { Link } from 'react-router';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import { ProductImage } from '../catalog/ProductImage.tsx';
import { useCartQuote } from './cart-api.ts';
import { MAX_PER_ITEM, removeLine, setQuantity } from './cart-model.ts';
import { cartStore } from './cart-store.ts';
import styles from './cart.module.css';
import { CouponForm } from './CouponForm.tsx';
import { OrderSummary } from './OrderSummary.tsx';
import { isPurchasable } from './quote-status.ts';
import { ShippingEstimate } from './ShippingEstimate.tsx';

export function CartPage() {
  usePageTitle('Carrinho');
  const query = useCartQuote();
  return (
    <QueryView query={query}>
      {(quote) => <CartContent quote={quote} isLoading={query.isFetching} />}
    </QueryView>
  );
}

function CartContent({ quote, isLoading }: { quote: CartQuoteDto; isLoading: boolean }) {
  const { items, unavailableVariantIds } = quote;
  if (items.length === 0 && unavailableVariantIds.length === 0) {
    return (
      <EmptyState
        title="Seu carrinho está vazio"
        description="Escolha uma linha e encontre a peça para o seu movimento."
        action={
          <Link to="/produtos" className={buttonClassName()}>
            Ver peças
          </Link>
        }
      />
    );
  }

  const removeUnavailable = () =>
    cartStore.set((cart) => unavailableVariantIds.reduce(removeLine, cart));

  return (
    <div className={styles.page} aria-busy={isLoading}>
      <section className={styles.items}>
        <h1>Carrinho</h1>
        {unavailableVariantIds.length > 0 && (
          <Alert tone="warning">
            Uma ou mais peças não estão mais à venda.{' '}
            <Button size="sm" variant="secondary" onClick={removeUnavailable}>
              Remover do carrinho
            </Button>
          </Alert>
        )}
        {items.map((item) => (
          <CartItem key={item.variantId} item={item} />
        ))}
      </section>
      <OrderSummary
        subtotalCents={quote.subtotalCents}
        discountCents={quote.discountCents}
        shippingCents={quote.shippingOptions[0]?.priceCents ?? null}
      >
        <CouponForm key={quote.coupon?.code} coupon={quote.coupon} />
        <ShippingEstimate
          options={quote.shippingOptions}
          error={quote.shippingError}
          isLoading={isLoading}
        />
        {isPurchasable(quote) ? (
          <Link to="/finalizar" className={buttonClassName({ fullWidth: true })}>
            Continuar a compra
          </Link>
        ) : (
          <p className={styles.problem}>Ajuste as peças indicadas para continuar.</p>
        )}
      </OrderSummary>
    </div>
  );
}

function CartItem({ item }: { item: CartItemDto }) {
  const { variantId, productName, imageUrl, availableStock, quantity } = item;
  const images = imageUrl ? [{ url: imageUrl, alt: '' }] : [];
  const exceedsStock = quantity > availableStock;
  return (
    <Card className={styles.item}>
      <div className={styles.thumbnail}>
        <ProductImage product={{ name: productName, images }} />
      </div>
      <div className={styles.itemInfo}>
        <Link to={`/produto/${item.productSlug}`}>{productName}</Link>
        <p className={styles.note}>
          Cor {item.color}, tamanho {item.size}
        </p>
        {exceedsStock && (
          <p className={styles.problem}>
            {availableStock === 0
              ? 'Esgotou. Remova para continuar.'
              : `Restam só ${availableStock}. Diminua a quantidade.`}
          </p>
        )}
        <Button
          variant="ghost"
          size="sm"
          className={styles.remove}
          onClick={() => cartStore.set((cart) => removeLine(cart, variantId))}
        >
          Remover
        </Button>
      </div>
      <QuantityStepper
        label={`Quantidade de ${productName}`}
        value={quantity}
        max={Math.min(MAX_PER_ITEM, availableStock)}
        onChange={(value) => cartStore.set((cart) => setQuantity(cart, variantId, value))}
      />
      <strong className={styles.itemTotal}>{formatMoney(item.unitPriceCents * quantity)}</strong>
    </Card>
  );
}
