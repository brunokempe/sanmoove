import type { SubscriberDto } from '@sanmoove/contracts';
import { Button, EmptyState, Table } from '@sanmoove/ui-kit';
import { formatDateTime } from '../../../shared/lib/format.ts';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import styles from '../admin.module.css';
import { useDeleteSubscriber, useSubscribers } from '../admin-api.ts';
import { ConfirmButton } from '../../../shared/ui/ConfirmButton.tsx';

/** Um valor iniciado por = + - @ seria executado como fórmula ao abrir a planilha. */
const csvCell = (value: string) => `"${value.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;

function downloadCsv(subscribers: SubscriberDto[]) {
  const rows = subscribers.map(({ email, subscribedAt }) =>
    [email, subscribedAt].map(csvCell).join(','),
  );
  const url = URL.createObjectURL(
    new Blob([['email,data', ...rows].join('\n')], { type: 'text/csv' }),
  );
  Object.assign(document.createElement('a'), {
    href: url,
    download: 'assinantes-sanmoove.csv',
  }).click();
  URL.revokeObjectURL(url);
}

export function SubscribersPage() {
  const remove = useDeleteSubscriber();
  return (
    <QueryView query={useSubscribers()}>
      {(subscribers) => (
        <div className={styles.stack}>
          <header className={styles.header}>
            <h1>Assinantes das novidades</h1>
            {subscribers.length > 0 && (
              <Button variant="secondary" onClick={() => downloadCsv(subscribers)}>
                Baixar planilha
              </Button>
            )}
          </header>
          {subscribers.length === 0 ? (
            <EmptyState
              title="Ninguém assinou ainda"
              description="O formulário fica no rodapé da loja."
            />
          ) : (
            <Table
              caption="Assinantes"
              rows={subscribers}
              rowKey={({ email }) => email}
              columns={[
                { header: 'E-mail', cell: ({ email }) => email },
                { header: 'Desde', cell: ({ subscribedAt }) => formatDateTime(subscribedAt) },
                {
                  header: '',
                  align: 'end',
                  cell: ({ email }) => (
                    <ConfirmButton
                      label="Remover"
                      question="Remover esta inscrição?"
                      explanation={`${email} deixa de fazer parte da lista.`}
                      mutation={remove}
                      input={email}
                    />
                  ),
                },
              ]}
            />
          )}
        </div>
      )}
    </QueryView>
  );
}
