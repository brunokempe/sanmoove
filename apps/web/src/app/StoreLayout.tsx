import { Outlet, ScrollRestoration } from 'react-router';
import styles from './StoreLayout.module.css';
import { StoreFooter } from './StoreFooter.tsx';
import { StoreHeader } from './StoreHeader.tsx';
import { WhatsAppButton } from './WhatsAppButton.tsx';

export const StoreLayout = () => (
  <div className={styles.layout}>
    <a className={styles.skip} href="#conteudo">
      Ir para o conteúdo
    </a>
    <StoreHeader />
    <main id="conteudo" className={styles.main}>
      <Outlet />
    </main>
    <StoreFooter />
    <WhatsAppButton />
    <ScrollRestoration getKey={({ pathname }) => pathname} />
  </div>
);
