import { Card, formatMoney } from '@sanmoove/ui-kit';
import { Link } from 'react-router';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import styles from './admin.module.css';
import { useDashboard } from './admin-api.ts';

export function DashboardPage() {
  return (
    <QueryView query={useDashboard()}>
      {({
        ordersToPrepare,
        ordersPreparing,
        ordersAwaitingPayment,
        paidLast30DaysCents,
        lowStock,
      }) => (
        <div className={styles.stack}>
          <h1>Início</h1>
          <div className={styles.metrics}>
            <Card>
              <Link to="/admin/pedidos?situacao=paid">
                <strong>{ordersToPrepare}</strong> para separar
              </Link>
            </Card>
            <Card>
              <Link to="/admin/pedidos?situacao=preparing">
                <strong>{ordersPreparing}</strong> em separação
              </Link>
            </Card>
            <Card>
              <Link to="/admin/pedidos?situacao=awaiting_payment">
                <strong>{ordersAwaitingPayment}</strong> aguardando pagamento
              </Link>
            </Card>
            <Card>
              <strong>{formatMoney(paidLast30DaysCents)}</strong> vendidos em 30 dias
            </Card>
          </div>
          <Card className={styles.stack}>
            <h2>Estoque acabando</h2>
            {lowStock.length === 0 && <p>Todas as variações têm mais de 3 unidades.</p>}
            <ul className={styles.list}>
              {lowStock.map(({ productId, productName, size, color, stock }) => (
                <li key={`${productId}-${size}-${color}`}>
                  <Link to={`/admin/pecas/${productId}`}>{productName}</Link>
                  <span>
                    {color}, {size}
                  </span>
                  <strong>{stock === 0 ? 'Esgotado' : `${stock} un.`}</strong>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </QueryView>
  );
}
