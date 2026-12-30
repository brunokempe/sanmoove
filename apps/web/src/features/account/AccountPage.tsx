import type { AccountDto } from '@sanmoove/contracts';
import { Alert, Button, buttonClassName, Card } from '@sanmoove/ui-kit';
import { Link, Navigate } from 'react-router';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { ConfirmButton } from '../../shared/ui/ConfirmButton.tsx';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import { useAccount, useDeleteAccount, useSignOut } from './account-api.ts';
import styles from './account.module.css';

export function AccountPage() {
  usePageTitle('Minha conta');
  return (
    <QueryView query={useAccount()}>
      {({ account }) =>
        account ? (
          <AccountDetails account={account} />
        ) : (
          <Navigate to="/entrar?voltar=/conta" replace />
        )
      }
    </QueryView>
  );
}

function AccountDetails({ account }: { account: AccountDto }) {
  const signOut = useSignOut();
  const remove = useDeleteAccount();
  return (
    <Card className={styles.gate}>
      <div>
        <h1>{account.name}</h1>
        <p className={styles.note}>{account.email}</p>
      </div>
      <Link to="/pedido" className={buttonClassName({ fullWidth: true })}>
        Meus pedidos
      </Link>
      <Button
        variant="secondary"
        fullWidth
        loading={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        Sair
      </Button>
      {signOut.isError && <Alert tone="danger">{signOut.error.message}</Alert>}
      <div>
        <ConfirmButton
          label="Excluir conta"
          question="Excluir sua conta?"
          explanation="Você perde o acesso à lista de pedidos, e não dá para desfazer. A loja mantém os registros das compras já feitas."
          mutation={remove}
          input={undefined}
        />
      </div>
    </Card>
  );
}
