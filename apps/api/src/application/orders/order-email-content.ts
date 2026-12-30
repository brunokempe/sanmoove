import type { Order, OrderEmailKind } from '../../domain/order.ts';
import type { StoreSettings } from '../../domain/store-settings.ts';
import { renderEmail, storeUrl, type Row } from '../email/email-layout.ts';
import type { EmailMessage } from '../ports/gateways.ts';

const money = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

interface Message {
  subject: string;
  title: string;
  paragraphs: string[];
}

const PAYMENT_HELP = {
  pix: 'Falta só pagar o Pix. O código está na página do pedido e vale por 1 hora.',
  boleto: 'Falta só pagar o boleto. O código de barras está na página do pedido.',
  credit_card: 'O pagamento está em análise. Avisamos assim que for aprovado.',
};

const PREPARING_NEXT = {
  carrier: 'Avisamos de novo quando o pacote for enviado.',
  local_delivery: 'Avisamos de novo quando sair para entrega.',
  pickup: 'Avisamos de novo quando estiver pronto para você retirar.',
};

function shippedMessage({ code, shipping, trackingCode }: Order, settings: StoreSettings): Message {
  if (shipping.kind === 'pickup') {
    const where = settings.companyAddress ? ` Endereço: ${settings.companyAddress}.` : '';
    return {
      subject: `Pedido ${code} pronto para retirada`,
      title: 'Pode vir buscar!',
      paragraphs: [`Suas peças estão separadas esperando você na loja.${where}`],
    };
  }
  if (shipping.kind === 'local_delivery') {
    return {
      subject: `Pedido ${code} saiu para entrega`,
      title: 'Seu pedido saiu para entrega!',
      paragraphs: ['Suas peças estão a caminho do endereço que você informou.'],
    };
  }
  return {
    subject: `Pedido ${code} enviado`,
    title: 'Seu pedido está a caminho!',
    paragraphs: [
      `Entregamos o pacote para ${shipping.carrier}.`,
      ...(trackingCode ? [`Código de rastreio: ${trackingCode}`] : []),
    ],
  };
}

function messageFor(kind: OrderEmailKind, order: Order, settings: StoreSettings): Message {
  const { code, payment, shipping } = order;
  switch (kind) {
    case 'received':
      return {
        subject: `Recebemos seu pedido ${code}`,
        title: 'Recebemos seu pedido!',
        paragraphs: [PAYMENT_HELP[payment.method]],
      };
    case 'paid':
      return {
        subject: `Pedido ${code} confirmado: pagamento aprovado`,
        title: 'Pedido e pagamento confirmados!',
        paragraphs: [
          `Recebemos o pagamento de ${money(order.totalCents)}. Agradecemos a sua compra!`,
          'Avisamos por aqui quando começarmos a separar suas peças.',
        ],
      };
    case 'preparing':
      return {
        subject: `Estamos separando seu pedido ${code}`,
        title: 'Estamos separando suas peças',
        paragraphs: [`Seu pedido já está sendo preparado. ${PREPARING_NEXT[shipping.kind]}`],
      };
    case 'shipped':
      return shippedMessage(order, settings);
  }
}

/** Aviso de uma etapa do pedido. O link leva o código secreto, como o da página do pedido. */
export function orderEmail(
  kind: OrderEmailKind,
  order: Order,
  settings: StoreSettings,
  publicUrl: string,
): EmailMessage {
  const totals: Row[] = [
    ...(order.discountCents > 0 ? [['Desconto', `-${money(order.discountCents)}`] as Row] : []),
    [
      order.shipping.label,
      order.shipping.priceCents > 0 ? money(order.shipping.priceCents) : 'Grátis',
    ],
    ['Total', money(order.totalCents)],
  ];
  const items = order.items.map((item): Row => [
    `${item.quantity}x ${item.productName} (${item.color}, ${item.size})`,
    money(item.unitPriceCents * item.quantity),
  ]);
  return renderEmail(
    {
      ...messageFor(kind, order, settings),
      to: order.customer.email,
      customerName: order.customer.name,
      action: {
        label: 'Acompanhar pedido',
        url: storeUrl(publicUrl, `/pedido/${order.code}#${order.accessToken}`),
      },
      summary: { title: `Pedido ${order.code}`, groups: [items, totals] },
    },
    settings,
  );
}
