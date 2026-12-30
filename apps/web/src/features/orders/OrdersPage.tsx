import { orderStatusLabel } from '@sanmoove/contracts';
import { buttonClassName, Card, EmptyState } from '@sanmoove/ui-kit';
import { Link } from 'react-router';
import { formatDate } from '../../shared/lib/format.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import { useAccount, useAccountOrders } from '../account/account-api.ts';
import { orderPath, savedOrdersStore, type SavedOrder } from './orders-api.ts';
import styles from './orders.module.css';

export function OrdersPage() {
  usePageTitle('Meus pedidos');
  return (
    <QueryView query={useAccount()}>
      {({ account }) => (account ? <AccountOrders /> : <GuestOrders />)}
    </QueryView>
  );
}

function AccountOrders() {
  return (
    <QueryView query={useAccountOrders()}>
      {(orders) =>
        orders.length === 0 ? (
          <EmptyState
            title="Você ainda não fez pedidos com esta conta"
            action={
              <Link to="/produtos" className={buttonClassName()}>
                Ver peças
              </Link>
            }
          />
        ) : (
          <OrderList
            orders={orders.map(({ order, accessToken }) => ({
              code: order.code,
              createdAt: order.createdAt,
              accessToken,
              status: orderStatusLabel(order),
            }))}
          />
        )
      }
    </QueryView>
  );
}

function GuestOrders() {
  const orders = savedOrdersStore.use();
  const signIn = (
    <Link to="/entrar?voltar=/pedido" className={buttonClassName()}>
      Entrar ou cadastrar
    </Link>
  );
  if (orders.length === 0) {
    return (
      <EmptyState
        title="Nenhum pedido neste navegador"
        description="Entre na sua conta para ver os pedidos feitos com ela, ou abra o link do pedido que você guardou."
        action={signIn}
      />
    );
  }
  return <OrderList orders={orders} />;
}

function OrderList({ orders }: { orders: (SavedOrder & { status?: string })[] }) {
  return (
    <div className={styles.page}>
      <h1>Meus pedidos</h1>
      {orders.map(({ code, accessToken, createdAt, status }) => (
        <Card key={code} className={styles.row}>
          <span>
            <strong>{code}</strong> feito em {formatDate(createdAt)}
            {status && <small className={styles.status}>{status}</small>}
          </span>
          <Link to={orderPath(code, accessToken)}>Acompanhar</Link>
        </Card>
      ))}
    </div>
  );
}
