import { loginInput } from '@sanmoove/contracts';
import { Alert, Button, Card, Logo, TextField } from '@sanmoove/ui-kit';
import type { FormEvent } from 'react';
import { useForm } from '../../shared/lib/use-form.ts';
import styles from './admin.module.css';
import { useSignIn } from './admin-api.ts';

export function LoginPage() {
  const form = useForm(loginInput, { email: '', password: '' });
  const signIn = useSignIn();

  function submit(event: FormEvent) {
    event.preventDefault();
    const credentials = form.validate();
    if (credentials) signIn.mutate(credentials, { onError: form.showError });
  }

  return (
    <main className={styles.login}>
      <Card>
        <form className={styles.stack} onSubmit={submit} noValidate>
          <Logo variant="full" className={styles.loginLogo} />
          <h1>Entrar no painel</h1>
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
      </Card>
    </main>
  );
}
