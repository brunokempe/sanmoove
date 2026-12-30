import type { OrderDto } from '@sanmoove/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '../../shared/api/http.ts';
import { createPersistentStore } from '../../shared/lib/persistent-store.ts';

export interface SavedOrder {
  code: string;
  accessToken: string;
  createdAt: string;
}

const POLL_INTERVAL_MS = 5000;
const MAX_SAVED = 20;

/** Compras feitas sem cadastro, guardadas só neste navegador. */
export const savedOrdersStore = createPersistentStore<SavedOrder[]>('sanmoove:orders', (stored) =>
  Array.isArray(stored) ? stored.filter((order) => typeof order?.code === 'string') : [],
);

export const rememberOrder = (order: SavedOrder) =>
  savedOrdersStore.set((orders) =>
    [order, ...orders.filter(({ code }) => code !== order.code)].slice(0, MAX_SAVED),
  );

/** O código secreto vai depois do `#`, parte do endereço que o navegador nunca envia ao servidor. */
export const orderPath = (code: string, accessToken: string) => `/pedido/${code}#${accessToken}`;

const authorize = (accessToken: string) => ({ 'x-order-token': accessToken });

export const useOrder = (code: string, accessToken: string) =>
  useQuery({
    queryKey: ['order', code, accessToken],
    queryFn: () =>
      request<OrderDto>(`/orders/${encodeURIComponent(code)}`, { headers: authorize(accessToken) }),
    refetchInterval: ({ state }) =>
      state.data?.status === 'awaiting_payment' ? POLL_INTERVAL_MS : false,
  });

export function useSimulatePayment(code: string, accessToken: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      request<void>(`/orders/${encodeURIComponent(code)}/simulate-payment`, {
        method: 'POST',
        headers: authorize(accessToken),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['order', code] }),
  });
}
