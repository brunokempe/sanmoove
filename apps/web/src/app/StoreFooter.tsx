import { Logo, nightTheme, ThemeProvider } from '@sanmoove/ui-kit';
import { Link } from 'react-router';
import { NewsletterForm } from '../features/content/NewsletterForm.tsx';
import { useStore } from '../features/store/store-api.ts';
import { InstagramLink } from './InstagramLink.tsx';
import styles from './StoreFooter.module.css';

const INSTITUTIONAL = [
  ['sobre', 'Sobre a marca'],
  ['contato', 'Contato'],
  ['trocas-e-devolucoes', 'Trocas e devoluções'],
  ['politica-de-privacidade', 'Política de privacidade'],
  ['termos-de-uso', 'Termos de uso'],
] as const;

export function StoreFooter() {
  const { data: store } = useStore();
  const companyData = [
    store?.companyName,
    store?.cnpj && `CNPJ ${store.cnpj}`,
    store?.companyAddress,
  ].filter(Boolean);
  return (
    <ThemeProvider theme={nightTheme}>
      <footer className={styles.footer}>
        <div className={styles.brand}>
          <Logo variant="full" tone="mono" className={styles.logo} />
          <InstagramLink className={styles.instagram} />
        </div>
        <nav aria-label="Institucional" className={styles.links}>
          {INSTITUTIONAL.map(([slug, label]) => (
            <Link key={slug} to={`/institucional/${slug}`}>
              {label}
            </Link>
          ))}
        </nav>
        <NewsletterForm />
        <div className={styles.company}>
          {companyData.length > 0 && <p>{companyData.join(' · ')}</p>}
          {store?.contactEmail && <a href={`mailto:${store.contactEmail}`}>{store.contactEmail}</a>}
          {store?.salesOpen && (
            <p>Pix, cartão de crédito e boleto, com pagamento processado pela Stone.</p>
          )}
        </div>
      </footer>
    </ThemeProvider>
  );
}
