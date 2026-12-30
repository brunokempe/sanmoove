import type { ProductDto } from '@sanmoove/contracts';
import { Logo } from '@sanmoove/ui-kit';
import styles from './catalog.module.css';

interface ProductImageProps {
  product: Pick<ProductDto, 'name' | 'images'>;
  index?: number;
  eager?: boolean;
}

/** Enquanto a peça não tem foto, mostra a marca no mesmo espaço (proporção 4:5). */
export function ProductImage({ product, index = 0, eager = false }: ProductImageProps) {
  const image = product.images[index];
  if (!image) {
    return (
      <div className={styles.placeholder}>
        <Logo variant="symbol" tone="mono" title={null} />
      </div>
    );
  }
  return (
    <img
      className={styles.image}
      src={image.url}
      alt={image.alt || product.name}
      width={800}
      height={1000}
      loading={eager ? 'eager' : 'lazy'}
    />
  );
}
