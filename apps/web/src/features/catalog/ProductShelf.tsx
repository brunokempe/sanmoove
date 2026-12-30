import { Link } from 'react-router';
import { useProducts } from './catalog-api.ts';
import styles from './catalog.module.css';
import { ProductCard } from './ProductCard.tsx';

interface ProductShelfProps {
  title: string;
  query: string;
  moreTo: string;
}

/** Vitrine da página inicial. Some quando não há peças, para não deixar um título vazio. */
export function ProductShelf({ title, query, moreTo }: ProductShelfProps) {
  const { data } = useProducts(query);
  if (!data?.items.length) return null;
  return (
    <section>
      <header className={styles.shelfHeader}>
        <h2>{title}</h2>
        <Link to={moreTo}>Ver mais</Link>
      </header>
      <div className={styles.grid}>
        {data.items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
