import type { OrderDto } from '@sanmoove/contracts';
import { Button, Card } from '@sanmoove/ui-kit';
import { useState } from 'react';
import { formatDateTime } from '../../shared/lib/format.ts';
import { useStore } from '../store/store-api.ts';
import { useSimulatePayment } from './orders-api.ts';
import styles from './orders.module.css';

export function PendingPayment({ order, accessToken }: { order: OrderDto; accessToken: string }) {
  const { data: store } = useStore();
  const simulate = useSimulatePayment(order.code, accessToken);
  const { pix, boleto } = order.payment;
  return (
    <Card className={styles.payment}>
      {pix && (
        <>
          {pix.qrCodeUrl && (
            <img src={pix.qrCodeUrl} alt="QR Code do Pix" width={220} height={220} />
          )}
          <p>
            Abra o app do banco, escolha Pix Copia e Cola e cole o código. Vale até{' '}
            {formatDateTime(order.paymentExpiresAt)}.
          </p>
          <CopyableCode label="Código Pix" value={pix.qrCode} />
        </>
      )}
      {boleto && (
        <>
          <p>Pague o boleto em até 3 dias. A confirmação pode levar até 3 dias úteis.</p>
          <CopyableCode label="Linha digitável" value={boleto.line} />
          {boleto.url && (
            <a href={boleto.url} target="_blank" rel="noreferrer">
              Abrir o boleto
            </a>
          )}
        </>
      )}
      {!pix && !boleto && (
        <p>
          Estamos confirmando o pagamento. Não é preciso pagar de novo: esta página se atualiza
          sozinha.
        </p>
      )}
      {store?.payment.provider === 'fake' && (
        <Button variant="secondary" loading={simulate.isPending} onClick={() => simulate.mutate()}>
          Simular pagamento (teste)
        </Button>
      )}
    </Card>
  );
}

function CopyableCode({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Sem permissão para copiar: o código continua visível para seleção manual.
      setCopied(false);
    }
  }
  return (
    <div className={styles.code}>
      <code aria-label={label}>{value}</code>
      <Button onClick={copy}>{copied ? 'Copiado' : 'Copiar código'}</Button>
    </div>
  );
}
