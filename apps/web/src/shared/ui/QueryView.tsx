import { Button, EmptyState, Spinner } from '@sanmoove/ui-kit';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiError } from '../api/http.ts';
import styles from './ui.module.css';

interface QueryViewProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}

/** Cobre espera, falha e "não encontrado" de qualquer consulta, para as telas cuidarem só do conteúdo. */
export function QueryView<T>({ query, children }: QueryViewProps<T>) {
  if (query.data !== undefined) return children(query.data);
  if (query.isPending) {
    return (
      <div className={styles.loading}>
        <Spinner />
      </div>
    );
  }
  if (query.error instanceof ApiError && query.error.status === 404) return <NotFound />;
  return (
    <EmptyState
      title="Não conseguimos carregar esta parte"
      description={query.error?.message ?? ''}
      action={<Button onClick={() => query.refetch()}>Tentar de novo</Button>}
    />
  );
}

export const NotFound = () => (
  <EmptyState
    title="Não encontramos esta página"
    description="O endereço pode ter mudado ou a peça saiu da loja."
  />
);
