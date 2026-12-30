import { Link, useLocation } from 'react-router';
import { useAccount } from '../features/account/account-api.ts';
import { withReturn } from '../features/account/return-to.ts';
import { UserIcon } from './icons.tsx';
import styles from './StoreHeader.module.css';

const ACCOUNT_PATHS = ['/entrar', '/cadastrar'];

export function AccountLink() {
  const { data } = useAccount();
  const { pathname, search } = useLocation();
  const account = data?.account;
  const returnTo = ACCOUNT_PATHS.includes(pathname) ? '/' : pathname + search;
  return (
    <Link
      to={account ? '/conta' : withReturn('/entrar', returnTo)}
      className={styles.action}
      aria-label={account ? `Minha conta, ${account.name}` : 'Entrar ou cadastrar'}
    >
      <UserIcon />
      <span className={styles.actionLabel}>
        {account ? `Olá, ${account.name.split(' ')[0]}` : 'Entrar ou cadastrar'}
      </span>
    </Link>
  );
}
