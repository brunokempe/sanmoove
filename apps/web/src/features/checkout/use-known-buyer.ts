import { useState } from 'react';
import { useAccount, useLastDelivery } from '../account/account-api.ts';
import { postalCodeStore } from '../cart/cart-store.ts';
import { usePostalCode } from '../cart/postal-code-api.ts';
import type { KnownBuyer } from './checkout-form.ts';

/**
 * `null` enquanto carrega. Se a consulta falhar, a compra segue como visitante:
 * preencher o formulário é uma ajuda, nunca um bloqueio.
 */
export function useKnownBuyer(): KnownBuyer | null {
  const session = useAccount();
  const account = session.data?.account ?? null;
  const delivery = useLastDelivery(account !== null);
  // O CEP é lido uma vez só: mudá-lo no formulário não pode recarregar a tela.
  const [postalCode] = useState(postalCodeStore.get);
  const location = usePostalCode(postalCode);
  if (location.isLoading || session.isPending || (account && delivery.isPending)) return null;
  return {
    account,
    lastDelivery: (account && delivery.data?.lastDelivery) ?? null,
    location: location.data?.address ?? null,
  };
}
