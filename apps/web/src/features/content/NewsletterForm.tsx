import { newsletterInput } from '@sanmoove/contracts';
import { Button, Checkbox, TextField } from '@sanmoove/ui-kit';
import type { FormEvent } from 'react';
import { useForm } from '../../shared/lib/use-form.ts';
import styles from './content.module.css';
import { useSubscribe } from './content-api.ts';

export function NewsletterForm() {
  const form = useForm(newsletterInput, { email: '', consent: false });
  const subscribe = useSubscribe();

  function submit(event: FormEvent) {
    event.preventDefault();
    const input = form.validate();
    if (input) subscribe.mutate(input, { onError: form.showError });
  }

  if (subscribe.isSuccess)
    return <p role="status">Pronto! Você vai receber as novidades da SanMoove.</p>;
  return (
    <form className={styles.newsletter} onSubmit={submit} noValidate>
      <h2>Receba as novidades</h2>
      <div className={styles.newsletterRow}>
        <TextField
          label="Seu e-mail"
          type="email"
          autoComplete="email"
          value={form.values.email}
          error={form.errors.email}
          onChange={(event) => form.set({ email: event.target.value })}
        />
        <Button type="submit" loading={subscribe.isPending}>
          Assinar
        </Button>
      </div>
      <Checkbox
        label="Aceito receber e-mails da SanMoove. Posso cancelar quando quiser."
        checked={form.values.consent}
        error={form.errors.consent}
        onChange={(event) => form.set({ consent: event.target.checked })}
      />
      {subscribe.isError && <p role="alert">{form.message}</p>}
    </form>
  );
}
