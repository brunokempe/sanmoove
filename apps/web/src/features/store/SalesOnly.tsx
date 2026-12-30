import { buttonClassName, EmptyState, Spinner } from '@sanmoove/ui-kit';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useStore } from './store-api.ts';
import { whatsappUrl } from './whatsapp.ts';

/** Carrinho e finalização só abrem com as vendas do site ligadas; na vitrine, a compra é pelo WhatsApp. */
export function SalesOnly({ children }: { children: ReactNode }) {
  const { data: store } = useStore();
  if (!store) return <Spinner />;
  if (store.salesOpen) return children;
  return (
    <EmptyState
      title="As compras pelo site começam em breve"
      description="Enquanto isso, escolha suas peças e fale com a gente pelo WhatsApp para comprar."
      action={
        store.whatsapp ? (
          <a
            className={buttonClassName()}
            href={whatsappUrl(store.whatsapp, 'Olá! Quero comprar peças da SanMoove.')}
            target="_blank"
            rel="noreferrer"
          >
            Comprar pelo WhatsApp
          </a>
        ) : (
          <Link className={buttonClassName()} to="/produtos">
            Ver as peças
          </Link>
        )
      }
    />
  );
}
