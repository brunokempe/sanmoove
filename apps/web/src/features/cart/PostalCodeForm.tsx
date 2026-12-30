import { postalCode } from '@sanmoove/contracts';
import { Button, TextField } from '@sanmoove/ui-kit';
import { useState, type FormEvent } from 'react';
import { formatPostalCode } from '../../shared/lib/format.ts';
import styles from './cart.module.css';
import { postalCodeStore } from './cart-store.ts';
import { usePostalCodeHint } from './postal-code-api.ts';

export function PostalCodeForm({ onSaved }: { onSaved?: () => void }) {
  const [typed, setTyped] = useState(() => formatPostalCode(postalCodeStore.get() ?? ''));
  const [error, setError] = useState<string>();
  const hint = usePostalCodeHint(typed.replace(/\D/g, ''));

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = postalCode.safeParse(typed);
    setError(result.error?.issues[0]?.message);
    if (!result.success) return;
    postalCodeStore.set(() => result.data);
    onSaved?.();
  }

  return (
    <form className={styles.inlineForm} onSubmit={submit} noValidate>
      <TextField
        label="CEP de entrega"
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="00000-000"
        value={typed}
        error={error}
        hint={hint}
        onChange={(event) => {
          setTyped(formatPostalCode(event.target.value));
          setError(undefined);
        }}
      />
      <Button type="submit" variant="secondary">
        Calcular
      </Button>
    </form>
  );
}
