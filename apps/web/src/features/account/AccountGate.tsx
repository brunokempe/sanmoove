import { Card } from '@sanmoove/ui-kit';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import { useAccount } from './account-api.ts';
import styles from './account.module.css';
import { useReturnTo } from './return-to.ts';

/** Moldura das telas de entrar e cadastrar. Quem já entrou segue direto para onde ia. */
export function AccountGate({ title, children }: { title: string; children: ReactNode }) {
  const returnTo = useReturnTo();
  return (
    <QueryView query={useAccount()}>
      {({ account }) =>
        account ? (
          <Navigate to={returnTo} replace />
        ) : (
          <Card className={styles.gate}>
            <h1>{title}</h1>
            {children}
          </Card>
        )
      }
    </QueryView>
  );
}
