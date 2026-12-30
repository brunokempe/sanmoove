import { orderStatusLabel, PAYMENT_METHOD_LABELS, type OrderDto } from '@sanmoove/contracts';
import { Alert, Card, formatMoney } from '@sanmoove/ui-kit';
import { useLocation, useParams } from 'react-router';
import { formatDateTime } from '../../shared/lib/format.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import { OrderSummary } from '../cart/OrderSummary.tsx';
import { PickupAddress, shippingName } from '../cart/ShippingLabel.tsx';
import { useOrder } from './orders-api.ts';
import styles from './orders.module.css';
import { PendingPayment } from './PendingPayment.tsx';

export function OrderPage() {
  const { code = '' } = useParams();
  const accessToken = useLocation().hash.slice(1);
  usePageTitle(`Pedido ${code}`);
  return (
    <QueryView query={useOrder(code, accessToken)}>
      {(order) => <OrderDetails order={order} accessToken={accessToken} />}
    </QueryView>
  );
}

function headline(order: OrderDto) {
  const { status, payment } = order;
  if (status === 'paid') return 'Pagamento confirmado!';
  if (status === 'awaiting_payment' && payment.method === 'pix') return 'Falta só pagar o Pix';
  return orderStatusLabel(order);
}

function OrderDetails({ order, accessToken }: { order: OrderDto; accessToken: string }) {
  const { payment, shipping } = order;
  return (
    <div className={styles.page}>
      <header>
        <h1>{headline(order)}</h1>
        <p>
          Pedido {order.code}, feito em {formatDateTime(order.createdAt)}
        </p>
      </header>
      {order.status === 'awaiting_payment' && (
        <PendingPayment order={order} accessToken={accessToken} />
      )}
      {order.status === 'canceled' && (
        <Alert tone="warning">
          Este pedido foi cancelado e as peças voltaram para a loja. Faça um novo quando quiser.
        </Alert>
      )}
      {order.status === 'paid' && (
        <Alert tone="success">Avisaremos por e-mail quando começarmos a separar suas peças.</Alert>
      )}
      {order.status === 'preparing' && <Alert tone="success">Estamos separando suas peças.</Alert>}
      {shipping.kind === 'pickup' && order.status !== 'canceled' && (
        <Alert>
          Retirada na loja: <PickupAddress />
        </Alert>
      )}
      {order.trackingCode && (
        <Alert tone="success">
          Código de rastreio: <strong>{order.trackingCode}</strong> ({shipping.carrier})
        </Alert>
      )}
      <Card className={styles.items}>
        <h2>Peças</h2>
        <ul>
          {order.items.map((item) => (
            <li key={item.variantId}>
              <span>
                {item.quantity}x {item.productName}
                <small>
                  Cor {item.color}, tamanho {item.size}
                </small>
              </span>
              <span>{formatMoney(item.unitPriceCents * item.quantity)}</span>
            </li>
          ))}
        </ul>
      </Card>
      <OrderSummary
        subtotalCents={order.subtotalCents}
        discountCents={order.discountCents}
        shippingCents={shipping.priceCents}
      >
        <p>
          {PAYMENT_METHOD_LABELS[payment.method]}
          {payment.installments > 1 && ` em ${payment.installments}x`}. {shippingName(shipping)}.
        </p>
      </OrderSummary>
      <p className={styles.note}>
        Guarde o link desta página para acompanhar o pedido em outro aparelho.
      </p>
    </div>
  );
}
