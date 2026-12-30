import { LINE_LABELS, PRODUCT_LINES } from '@sanmoove/contracts';
import { Dialog, Logo } from '@sanmoove/ui-kit';
import { useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router';
import { countItems } from '../features/cart/cart-model.ts';
import { cartStore } from '../features/cart/cart-store.ts';
import { DeliveryLocation } from '../features/cart/DeliveryLocation.tsx';
import { useStore } from '../features/store/store-api.ts';
import { pluralize } from '../shared/lib/format.ts';
import { AccountLink } from './AccountLink.tsx';
import { CartIcon, MenuIcon, OrdersIcon, SearchIcon } from './icons.tsx';
import { InstagramLink } from './InstagramLink.tsx';
import styles from './StoreHeader.module.css';

const LINKS = [
  ...PRODUCT_LINES.map((line) => ({ to: `/linha/${line}`, label: LINE_LABELS[line] })),
  { to: '/ofertas', label: 'Ofertas' },
  { to: '/blog', label: 'Blog' },
  { to: '/institucional/contato', label: 'Contato' },
];

export function StoreHeader() {
  const { data: store } = useStore();
  const itemCount = countItems(cartStore.use());
  const { key } = useLocation();
  const salesOpen = store?.salesOpen === true;

  return (
    <header className={styles.header}>
      {store?.announcement && <p className={styles.announcement}>{store.announcement}</p>}
      <div className={styles.bar}>
        <MobileMenu key={key} salesOpen={salesOpen} />
        <Link to="/" className={styles.logo} aria-label="SanMoove, página inicial">
          <Logo title={null} />
        </Link>
        <SearchBox />
        <AccountLink />
        {salesOpen && (
          <>
            <Link to="/pedido" className={styles.action}>
              <OrdersIcon />
              <span className={styles.actionLabel}>Meus pedidos</span>
            </Link>
            <Link
              to="/carrinho"
              className={styles.action}
              aria-label={`Carrinho, ${pluralize(itemCount, 'peça', 'peças')}`}
            >
              <CartIcon />
              <span className={styles.actionLabel}>Carrinho</span>
              {itemCount > 0 && <span className={styles.count}>{itemCount}</span>}
            </Link>
          </>
        )}
      </div>
      <div className={styles.navigation}>
        {salesOpen && <DeliveryLocation />}
        <nav aria-label="Categorias" className={styles.links}>
          {LINKS.map(({ to, label }) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
        </nav>
        <InstagramLink className={styles.instagram} />
      </div>
    </header>
  );
}

function SearchBox() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const current = params.get('busca') ?? '';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = String(new FormData(event.currentTarget).get('busca') ?? '').trim();
    void navigate(term ? `/produtos?${new URLSearchParams({ busca: term })}` : '/produtos');
  }

  return (
    <form role="search" className={styles.search} onSubmit={submit}>
      <input
        key={current}
        type="search"
        name="busca"
        defaultValue={current}
        placeholder="Buscar legging, maiô, collant…"
        aria-label="Buscar peças"
        maxLength={80}
      />
      <button type="submit" aria-label="Buscar">
        <SearchIcon />
      </button>
    </form>
  );
}

/** Recebe uma `key` por navegação: ao escolher um link, o menu volta fechado. */
function MobileMenu({ salesOpen }: { salesOpen: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.menuButton}
        aria-label="Abrir menu"
        onClick={() => setOpen(true)}
      >
        <MenuIcon />
      </button>
      <Dialog open={open} title="Categorias" placement="left" onClose={() => setOpen(false)}>
        <nav aria-label="Menu" className={styles.drawer}>
          <NavLink to="/produtos">Todas as peças</NavLink>
          {LINKS.map(({ to, label }) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
          {salesOpen && <NavLink to="/pedido">Meus pedidos</NavLink>}
          <NavLink to="/conta">Minha conta</NavLink>
          <InstagramLink />
        </nav>
      </Dialog>
    </>
  );
}
