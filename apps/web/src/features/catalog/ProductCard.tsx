import type { ProductDto } from '@sanmoove/contracts';
import { Price } from '@sanmoove/ui-kit';
import { Link } from 'react-router';
import { pluralize } from '../../shared/lib/format.ts';
import { installmentOptions } from '../store/installments.ts';
import { useStore } from '../store/store-api.ts';
import styles from './catalog.module.css';
import { ProductImage } from './ProductImage.tsx';

export function ProductCard({ product }: { product: ProductDto }) {
  const { data: store } = useStore();
  const colorCount = new Set(product.variants.map(({ color }) => color)).size;
  const isSoldOut = product.variants.every(({ stock }) => stock === 0);
  const installments = store && installmentOptions(product.priceCents, store).at(-1);
  const hasFreeShipping =
    store?.freeShippingMinCents != null && product.priceCents >= store.freeShippingMinCents;

  return (
    <article className={styles.card}>
      <ProductImage product={product} />
      <div className={styles.cardBody}>
        <h3 className={styles.cardName}>
          <Link to={`/produto/${product.slug}`}>{product.name}</Link>
        </h3>
        <Price cents={product.priceCents} compareAtCents={product.compareAtPriceCents} />
        {installments && installments.installments > 1 && (
          <p className={styles.installments}>{installments.label}</p>
        )}
        {hasFreeShipping && <p className={styles.freeShipping}>Frete grátis</p>}
        <p className={styles.cardNote}>
          {isSoldOut ? 'Esgotado' : pluralize(colorCount, 'cor', 'cores')}
        </p>
      </div>
    </article>
  );
}
