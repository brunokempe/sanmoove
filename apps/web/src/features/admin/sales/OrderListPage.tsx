import {
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  orderStatusLabel,
  type AdminOrderDto,
  type OrderStatus,
} from '@sanmoove/contracts';
import {
  Badge,
  EmptyState,
  formatMoney,
  Pagination,
  SelectField,
  Table,
  type TableColumn,
  type Tone,
} from '@sanmoove/ui-kit';
import { Link, useSearchParams } from 'react-router';
import { formatDateTime } from '../../../shared/lib/format.ts';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import styles from '../admin.module.css';
import { useAdminOrders } from '../admin-api.ts';

const STATUS_TONES: Record<OrderStatus, Tone> = {
  awaiting_payment: 'warning',
  paid: 'accent',
  preparing: 'accent',
  shipped: 'neutral',
  delivered: 'success',
  canceled: 'danger',
};

export const OrderStatusBadge = ({ order }: { order: AdminOrderDto }) => (
  <Badge tone={STATUS_TONES[order.status]}>{orderStatusLabel(order)}</Badge>
);

const COLUMNS: TableColumn<AdminOrderDto>[] = [
  { header: 'Pedido', cell: ({ id, code }) => <Link to={`/admin/pedidos/${id}`}>{code}</Link> },
  { header: 'Data', cell: ({ createdAt }) => formatDateTime(createdAt) },
  { header: 'Cliente', cell: ({ customer }) => customer.name },
  { header: 'Total', align: 'end', cell: ({ totalCents }) => formatMoney(totalCents) },
  {
    header: 'Situação',
    cell: (order) => (
      <>
        <OrderStatusBadge order={order} />{' '}
        {order.attentionNote && <Badge tone="danger">Conferir</Badge>}
      </>
    ),
  },
];

export function OrderListPage() {
  const [params, setParams] = useSearchParams();
  const status = ORDER_STATUSES.find((option) => option === params.get('situacao')) ?? null;
  const page = Math.max(1, Math.trunc(Number(params.get('pagina'))) || 1);
  const update = (nextStatus: string, nextPage = 1) =>
    setParams({
      ...(nextStatus && { situacao: nextStatus }),
      ...(nextPage > 1 && { pagina: String(nextPage) }),
    });

  return (
    <div className={styles.stack}>
      <header className={styles.header}>
        <h1>Pedidos</h1>
        <SelectField
          label="Situação"
          value={status ?? ''}
          onChange={(event) => update(event.target.value)}
        >
          <option value="">Todas</option>
          {ORDER_STATUSES.map((option) => (
            <option key={option} value={option}>
              {ORDER_STATUS_LABELS[option]}
            </option>
          ))}
        </SelectField>
      </header>
      <QueryView query={useAdminOrders(status, page)}>
        {({ items, total, pageSize }) =>
          items.length === 0 ? (
            <EmptyState title="Nenhum pedido por aqui" />
          ) : (
            <>
              <Table caption="Pedidos" columns={COLUMNS} rows={items} rowKey={({ id }) => id} />
              <Pagination
                page={page}
                pageCount={Math.ceil(total / pageSize)}
                onChange={(next) => update(status ?? '', next)}
              />
            </>
          )
        }
      </QueryView>
    </div>
  );
}
