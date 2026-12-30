import {
  ORDER_EMAIL_LABELS,
  PAYMENT_METHOD_LABELS,
  type AdminOrderDetailDto,
  type AdminOrderDto,
} from '@sanmoove/contracts';
import {
  Alert,
  Button,
  Card,
  formatMoney,
  Table,
  TextField,
  type TableColumn,
} from '@sanmoove/ui-kit';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { formatDateTime, formatPostalCode } from '../../../shared/lib/format.ts';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import { OrderSummary } from '../../cart/OrderSummary.tsx';
import { shippingName } from '../../cart/ShippingLabel.tsx';
import styles from '../admin.module.css';
import { useAdminOrder, useOrderTransition } from '../admin-api.ts';
import { ConfirmButton } from '../../../shared/ui/ConfirmButton.tsx';
import { OrderStatusBadge } from './OrderListPage.tsx';

const ITEM_COLUMNS: TableColumn<AdminOrderDto['items'][number]>[] = [
  { header: 'SKU', cell: ({ sku }) => sku },
  { header: 'Peça', cell: ({ productName }) => productName },
  { header: 'Variação', cell: ({ color, size }) => `${color}, ${size}` },
  { header: 'Qtd.', align: 'end', cell: ({ quantity }) => quantity },
  { header: 'Valor', align: 'end', cell: ({ unitPriceCents }) => formatMoney(unitPriceCents) },
];

export function OrderDetailPage() {
  const { id = '' } = useParams();
  return (
    <QueryView query={useAdminOrder(id)}>
      {(order) => <OrderDetail key={order.status} order={order} />}
    </QueryView>
  );
}

function OrderDetail({ order }: { order: AdminOrderDetailDto }) {
  const { customer, address, payment, shipping } = order;
  return (
    <div className={styles.stack}>
      <Link to="/admin/pedidos">Voltar aos pedidos</Link>
      <header className={styles.header}>
        <h1>{order.code}</h1>
        <OrderStatusBadge order={order} />
      </header>
      {order.attentionNote && <Alert tone="warning">{order.attentionNote}</Alert>}
      <OrderActions order={order} />
      <Table
        caption="Peças do pedido"
        columns={ITEM_COLUMNS}
        rows={order.items}
        rowKey={({ variantId }) => variantId}
      />
      <div className={styles.metrics}>
        <Card className={styles.stack}>
          <h2>Cliente</h2>
          <p>
            {customer.name}
            <br />
            {customer.email}
            <br />
            {customer.phone}
            <br />
            CPF {customer.cpf}
          </p>
        </Card>
        <Card className={styles.stack}>
          <h2>Entrega</h2>
          <p>
            {address.street}, {address.number} {address.complement}
            <br />
            {address.district}, {address.city}/{address.state}
            <br />
            CEP {formatPostalCode(address.postalCode)}
          </p>
          <p>
            {shippingName(shipping)}
            {order.trackingCode && `, rastreio ${order.trackingCode}`}
          </p>
        </Card>
        <OrderSummary
          subtotalCents={order.subtotalCents}
          discountCents={order.discountCents}
          shippingCents={shipping.priceCents}
        >
          <p>
            {PAYMENT_METHOD_LABELS[payment.method]}, {payment.installments}x, em{' '}
            {formatDateTime(order.createdAt)}
            {order.couponCode && `, cupom ${order.couponCode}`}
          </p>
        </OrderSummary>
        <Card className={styles.stack}>
          <h2>E-mails ao cliente</h2>
          {order.emails.length === 0 && <p>Nenhum aviso até agora.</p>}
          <ul>
            {order.emails.map(({ kind, sentAt, failedReason }) => (
              <li key={kind}>
                {ORDER_EMAIL_LABELS[kind]}: {sentAt && `enviado em ${formatDateTime(sentAt)}`}
                {failedReason && `não foi enviado (${failedReason})`}
                {!sentAt && !failedReason && 'na fila de envio'}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

const SHIP_ACTIONS: Record<AdminOrderDto['shipping']['kind'], string> = {
  carrier: 'Marcar como enviado',
  local_delivery: 'Saiu para entrega',
  pickup: 'Marcar como pronto para retirada',
};

function OrderActions({ order }: { order: AdminOrderDto }) {
  const [trackingCode, setTrackingCode] = useState('');
  const transition = useOrderTransition(order.id);
  const prepare = useOrderTransition(order.id);
  const cancel = useOrderTransition(order.id);
  const { kind } = order.shipping;
  const isPickup = kind === 'pickup';
  const hasTracking = !isPickup && kind !== 'local_delivery';
  const toShip = order.status === 'paid' || order.status === 'preparing';
  const canCancel = toShip || order.status === 'awaiting_payment';
  if (!canCancel && order.status !== 'shipped') return null;

  return (
    <Card className={styles.stack}>
      {order.status === 'paid' && (
        <div>
          <Button
            loading={prepare.isPending}
            onClick={() => prepare.mutate({ status: 'preparing' })}
          >
            Iniciar separação
          </Button>
        </div>
      )}
      {toShip && (
        <>
          {hasTracking && (
            <TextField
              label="Código de rastreio (opcional)"
              value={trackingCode}
              maxLength={60}
              onChange={(event) => setTrackingCode(event.target.value)}
            />
          )}
          <div>
            <Button
              variant={order.status === 'paid' ? 'secondary' : 'primary'}
              loading={transition.isPending}
              onClick={() => transition.mutate({ status: 'shipped', trackingCode })}
            >
              {SHIP_ACTIONS[kind]}
            </Button>
          </div>
        </>
      )}
      {order.status === 'shipped' && (
        <div>
          <Button
            loading={transition.isPending}
            onClick={() => transition.mutate({ status: 'delivered' })}
          >
            {isPickup ? 'Marcar como retirado' : 'Marcar como entregue'}
          </Button>
        </div>
      )}
      {prepare.isError && <Alert tone="danger">{prepare.error.message}</Alert>}
      {transition.isError && <Alert tone="danger">{transition.error.message}</Alert>}
      {canCancel && (
        <div>
          <ConfirmButton
            label="Cancelar pedido"
            question="Cancelar este pedido?"
            explanation="As peças voltam ao estoque. Se o pagamento já foi feito, a devolução do dinheiro precisa ser feita no painel da Stone."
            mutation={cancel}
            input={{ status: 'canceled' as const }}
          />
        </div>
      )}
    </Card>
  );
}
