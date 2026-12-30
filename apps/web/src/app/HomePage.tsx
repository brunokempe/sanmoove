import { LINE_LABELS, PRODUCT_LINES, type ProductLine } from '@sanmoove/contracts';
import { brand, buttonClassName, Logo } from '@sanmoove/ui-kit';
import { useEffect, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { ProductShelf } from '../features/catalog/ProductShelf.tsx';
import { useStore } from '../features/store/store-api.ts';
import styles from './HomePage.module.css';

const LINE_COLORS: Record<ProductLine, string> = {
  fitness: brand.indigo,
  ballet: brand.magenta,
  natacao: brand.navy,
  praia: brand.wine,
  plus: brand.graphite,
};

export function HomePage() {
  const { data: store } = useStore();
  useEffect(() => {
    document.title = 'SanMoove | Moda e Movimento';
  }, []);

  return (
    <div className={styles.home}>
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <h1>{store?.heroTitle ?? 'Movimente-se'}</h1>
          <p>{store?.heroSubtitle}</p>
          <Link to="/produtos" className={buttonClassName()}>
            Ver todas as peças
          </Link>
        </div>
        <Logo variant="symbol" title={null} className={styles.heroMark} />
      </section>

      <nav aria-label="Linhas" className={styles.lines}>
        {PRODUCT_LINES.map((line) => (
          <Link
            key={line}
            to={`/linha/${line}`}
            style={{ '--tile': LINE_COLORS[line] } as CSSProperties}
          >
            {LINE_LABELS[line]}
          </Link>
        ))}
      </nav>

      <ProductShelf title="Destaques" query="featured=true&pageSize=8" moreTo="/produtos" />
      <ProductShelf title="Ofertas" query="onSale=true&pageSize=4" moreTo="/ofertas" />
    </div>
  );
}
