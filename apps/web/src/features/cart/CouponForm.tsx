import type { CartQuoteDto } from '@sanmoove/contracts';
import { Button, TextField } from '@sanmoove/ui-kit';
import type { FormEvent } from 'react';
import styles from './cart.module.css';
import { cartStore } from './cart-store.ts';

export function CouponForm({ coupon }: { coupon: CartQuoteDto['coupon'] }) {
  const setCoupon = (couponCode: string | null) =>
    cartStore.set((cart) => ({ ...cart, couponCode }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = String(new FormData(event.currentTarget).get('coupon') ?? '');
    setCoupon(typed.trim().toUpperCase() || null);
  }

  if (coupon?.applied) {
    return (
      <div className={styles.couponApplied}>
        <span>
          Cupom <strong>{coupon.code}</strong> aplicado
        </span>
        <Button variant="ghost" size="sm" onClick={() => setCoupon(null)}>
          Remover
        </Button>
      </div>
    );
  }
  return (
    <form className={styles.inlineForm} onSubmit={submit}>
      <TextField
        label="Cupom de desconto"
        name="coupon"
        autoCapitalize="characters"
        maxLength={30}
        defaultValue={coupon?.code}
        error={coupon?.message ?? undefined}
      />
      <Button type="submit" variant="secondary">
        Aplicar
      </Button>
    </form>
  );
}
