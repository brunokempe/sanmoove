import { loginInput } from '@sanmoove/contracts';
import { Alert, Button, TextField } from '@sanmoove/ui-kit';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useForm } from '../../shared/lib/use-form.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { useSignIn } from './account-api.ts';
import styles from './account.module.css';
import { AccountGate } from './AccountGate.tsx';
import { GoogleButton } from './GoogleButton.tsx';
import { useReturnTo, withReturn } from './return-to.ts';

export function SignInPage() {
  usePageTitle('Entrar');
  const [params] = useSearchParams();
  const returnTo = useReturnTo();
  const form = useForm(loginInput, { email: '', password: '' });
  const signIn = useSignIn();

  function submit(event: FormEvent) {
    event.preventDefault();
    const credentials = form.validate();
    if (credentials) signIn.mutate(credentials, { onError: form.showError });
  }

  return (
    <AccountGate title="Entrar">
      {params.get('erro') === 'google' && (
        <Alert tone="warning">A entrada com o Google não foi concluída. Tente de novo.</Alert>
      )}
      <GoogleButton />
      <form className={styles.form} onSubmit={submit} noValidate>
        <TextField
          label="E-mail"
          type="email"
          autoComplete="username"
          value={form.values.email}
          error={form.errors.email}
          onChange={(event) => form.set({ email: event.target.value })}
        />
        <TextField
          label="Senha"
          type="password"
          autoComplete="current-password"
          value={form.values.password}
          error={form.errors.password}
          onChange={(event) => form.set({ password: event.target.value })}
        />
        {form.message && <Alert tone="danger">{form.message}</Alert>}
        <Button type="submit" fullWidth loading={signIn.isPending}>
          Entrar
        </Button>
      </form>
      <p>
        Ainda não tem conta? <Link to={withReturn('/cadastrar', returnTo)}>Cadastre-se</Link>
      </p>
    </AccountGate>
  );
}
