import { Card, formatMoney } from '@sanmoove/ui-kit';
import type { ReactNode } from 'react';
import styles from './cart.module.css';
import { shippingPrice } from './ShippingEstimate.tsx';

interface OrderSummaryProps {
  subtotalCents: number;
  discountCents: number;
  shippingCents: number | null;
  children?: ReactNode;
}

export function OrderSummary({
  subtotalCents,
  discountCents,
  shippingCents,
  children,
}: OrderSummaryProps) {
  return (
    <Card className={styles.summary}>
      <h2>Resumo</h2>
      <dl>
        <div>
          <dt>Peças</dt>
          <dd>{formatMoney(subtotalCents)}</dd>
        </div>
        {discountCents > 0 && (
          <div>
            <dt>Desconto</dt>
            <dd>−{formatMoney(discountCents)}</dd>
          </div>
        )}
        {shippingCents !== null && (
          <div>
            <dt>Frete</dt>
            <dd>{shippingPrice(shippingCents)}</dd>
          </div>
        )}
        <div className={styles.total}>
          <dt>{shippingCents === null ? 'Total sem frete' : 'Total'}</dt>
          <dd>{formatMoney(subtotalCents - discountCents + (shippingCents ?? 0))}</dd>
        </div>
      </dl>
      {children}
    </Card>
  );
}
