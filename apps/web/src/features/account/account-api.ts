import type {
  AccountDto,
  AccountSessionDto,
  LastDeliveryDto,
  PlacedOrderDto,
} from '@sanmoove/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '../../shared/api/http.ts';

const ACCOUNT_KEY = ['account'];
const SESSION_KEY = [...ACCOUNT_KEY, 'session'];

/** Conta de quem está navegando; `account` é `null` para visitantes. */
export const useAccount = () =>
  useQuery({ queryKey: SESSION_KEY, queryFn: () => request<AccountSessionDto>('/account') });

export const useAccountOrders = () =>
  useQuery({
    queryKey: [...ACCOUNT_KEY, 'orders'],
    queryFn: () => request<PlacedOrderDto[]>('/account/orders'),
  });

export const useLastDelivery = (enabled: boolean) =>
  useQuery({
    queryKey: [...ACCOUNT_KEY, 'last-delivery'],
    queryFn: () => request<LastDeliveryDto>('/account/last-delivery'),
    enabled,
  });

function useStartSession<Input>(path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Input) => request<AccountSessionDto>(path, { method: 'POST', body }),
    onSuccess: (session) => queryClient.setQueryData(SESSION_KEY, session),
  });
}
export const useRegister = () => useStartSession<AccountDto & { password: string }>('/account');
export const useSignIn = () =>
  useStartSession<{ email: string; password: string }>('/account/session');

function useEndSession(path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => request<void>(path, { method: 'DELETE' }),
    onSuccess() {
      // Tira da memória os dados pessoais de quem saiu.
      queryClient.removeQueries({
        predicate: ({ queryKey }) => queryKey[0] === 'account' && queryKey[1] !== 'session',
      });
      queryClient.setQueryData<AccountSessionDto>(SESSION_KEY, { account: null });
    },
  });
}
export const useSignOut = () => useEndSession('/account/session');
export const useDeleteAccount = () => useEndSession('/account');
