import { registerInput } from '@sanmoove/contracts';
import { Alert, Button, TextField } from '@sanmoove/ui-kit';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { useForm } from '../../shared/lib/use-form.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { useRegister } from './account-api.ts';
import styles from './account.module.css';
import { AccountGate } from './AccountGate.tsx';
import { GoogleButton } from './GoogleButton.tsx';
import { useReturnTo, withReturn } from './return-to.ts';

export function RegisterPage() {
  usePageTitle('Cadastrar');
  const returnTo = useReturnTo();
  const form = useForm(registerInput, { name: '', email: '', password: '' });
  const register = useRegister();

  function submit(event: FormEvent) {
    event.preventDefault();
    const data = form.validate();
    if (data) register.mutate(data, { onError: form.showError });
  }

  return (
    <AccountGate title="Criar conta">
      <p>Acompanhe seus pedidos em qualquer aparelho e compre sem digitar tudo de novo.</p>
      <GoogleButton />
      <form className={styles.form} onSubmit={submit} noValidate>
        <TextField
          label="Nome"
          autoComplete="name"
          value={form.values.name}
          error={form.errors.name}
          onChange={(event) => form.set({ name: event.target.value })}
        />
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
          autoComplete="new-password"
          hint="Ao menos 8 caracteres."
          value={form.values.password}
          error={form.errors.password}
          onChange={(event) => form.set({ password: event.target.value })}
        />
        {form.message && <Alert tone="danger">{form.message}</Alert>}
        <Button type="submit" fullWidth loading={register.isPending}>
          Criar conta
        </Button>
      </form>
      <p className={styles.note}>
        Ao criar a conta, você concorda com os{' '}
        <Link to="/institucional/termos-de-uso">termos de uso</Link> e a{' '}
        <Link to="/institucional/politica-de-privacidade">política de privacidade</Link>.
      </p>
      <p>
        Já tem conta? <Link to={withReturn('/entrar', returnTo)}>Entre</Link>
      </p>
    </AccountGate>
  );
}
