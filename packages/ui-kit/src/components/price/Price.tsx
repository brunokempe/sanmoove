import { classNames } from '../../lib/class-names.ts';
import { formatMoney } from '../../lib/money.ts';
import styles from './Price.module.css';

export interface PriceProps {
  cents: number;
  compareAtCents?: number | null;
  size?: 'md' | 'lg';
}

export function Price({ cents, compareAtCents, size = 'md' }: PriceProps) {
  const isOnSale = compareAtCents != null && compareAtCents > cents;
  return (
    <div className={classNames(styles.price, styles[size])}>
      {isOnSale && (
        <s className={styles.before}>
          <span className={styles.srOnly}>De </span>
          {formatMoney(compareAtCents)}
        </s>
      )}
      <span className={styles.current}>
        {isOnSale && <span className={styles.srOnly}>por </span>}
        {formatMoney(cents)}
        {isOnSale && (
          <span className={styles.off}>{Math.round((1 - cents / compareAtCents) * 100)}% off</span>
        )}
      </span>
    </div>
  );
}
