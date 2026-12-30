import type { ShippingOptionDto } from '@sanmoove/contracts';
import { formatMoney } from '@sanmoove/ui-kit';
import styles from './cart.module.css';
import { PostalCodeForm } from './PostalCodeForm.tsx';
import { ShippingLabel } from './ShippingLabel.tsx';

export const shippingPrice = (cents: number) => (cents === 0 ? 'Grátis' : formatMoney(cents));

interface ShippingEstimateProps {
  options: ShippingOptionDto[];
  error: string | null;
  isLoading: boolean;
  hint?: string | null;
}

export function ShippingEstimate({
  options,
  error,
  isLoading,
  hint = null,
}: ShippingEstimateProps) {
  return (
    <div className={styles.estimate} aria-busy={isLoading}>
      <PostalCodeForm />
      {error && (
        <p role="status" className={styles.problem}>
          {error}
        </p>
      )}
      {hint && <p className={styles.note}>{hint}</p>}
      {options.length > 0 && (
        <ul className={styles.options}>
          {options.map((option) => (
            <li key={option.serviceId}>
              <ShippingLabel option={option} />
              <strong>{shippingPrice(option.priceCents)}</strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
