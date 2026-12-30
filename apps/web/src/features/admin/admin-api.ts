import type {
  AdminDto,
  AdminOrderDetailDto,
  AdminOrderDto,
  CouponDto,
  DashboardDto,
  OrderStatus,
  PageDto,
  PageOf,
  PostDto,
  ProductDto,
  ProductListDto,
  InventorySyncDto,
  StockItemDto,
  StockMovementDto,
  StockMovementInput,
  StoreSettingsDto,
  SubscriberDto,
} from '@sanmoove/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, request, type RequestOptions } from '../../shared/api/http.ts';

const SESSION_KEY = ['admin', 'session'];
const adminRequest = <T>(path: string, options?: RequestOptions) =>
  request<T>(`/admin${path}`, options);

const useAdminQuery = <T>(path: string) =>
  useQuery({
    queryKey: ['admin', path],
    queryFn: () => adminRequest<T>(path),
    placeholderData: keepPreviousData,
  });

export const useSession = () =>
  useQuery({
    queryKey: SESSION_KEY,
    queryFn: () => adminRequest<AdminDto>('/session'),
    staleTime: 60_000,
  });

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials: { email: string; password: string }) =>
      adminRequest<AdminDto>('/session', { method: 'POST', body: credentials }),
    onSuccess: (session) => queryClient.setQueryData(SESSION_KEY, session),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminRequest<void>('/session', { method: 'DELETE' }),
    onSettled: () => queryClient.resetQueries({ queryKey: ['admin'] }),
  });
}

/** Toda alteração recarrega os dados em tela; se o acesso venceu, o painel volta para o login. */
function useAdminMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => void queryClient.invalidateQueries(),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        void queryClient.invalidateQueries({ queryKey: SESSION_KEY });
      }
    },
  });
}

interface Saved<T> {
  id?: string | undefined;
  data: T;
}
/** Com `id` atualiza o registro; sem `id` cria um novo. */
const useSave = <Input, Output>(resource: string) =>
  useAdminMutation(({ id, data }: Saved<Input>) =>
    adminRequest<Output>(id ? `${resource}/${id}` : resource, {
      method: id ? 'PUT' : 'POST',
      body: data,
    }),
  );
const useDelete = (resource: string) =>
  useAdminMutation((id: string) =>
    adminRequest<void>(`${resource}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  );

export const useDashboard = () => useAdminQuery<DashboardDto>('/dashboard');

export const useAdminProducts = (search: string, page: number) =>
  useAdminQuery<ProductListDto>(
    `/products?${new URLSearchParams({ search, page: String(page), sort: 'newest' })}`,
  );
export const useAdminProduct = (id: string) => useAdminQuery<ProductDto>(`/products/${id}`);
export const useSaveProduct = () => useSave<unknown, ProductDto>('/products');
export const useDeleteProduct = () => useDelete('/products');
export const useUploadImage = () =>
  useAdminMutation((file: File) => {
    const body = new FormData();
    body.append('image', file);
    return adminRequest<{ url: string }>('/images', { method: 'POST', body });
  });

export const useStock = (search: string, lowOnly: boolean, page: number) =>
  useAdminQuery<PageOf<StockItemDto>>(
    `/stock?${new URLSearchParams({ search, page: String(page), ...(lowOnly && { lowOnly: 'true' }) })}`,
  );
export const useStockMovements = (page: number) =>
  useAdminQuery<PageOf<StockMovementDto>>(`/stock/movements?page=${page}`);
export const useRegisterStock = () =>
  useAdminMutation((body: StockMovementInput) =>
    adminRequest<StockMovementDto[]>('/stock/movements', { method: 'POST', body }),
  );

export const useInventorySync = () => useAdminQuery<InventorySyncDto>('/inventory-sync');
export const useRetryInventorySync = () =>
  useAdminMutation(() => adminRequest<void>('/inventory-sync/retry', { method: 'POST' }));
export const useDiscardInventoryChange = () =>
  useAdminMutation((id: number) =>
    adminRequest<void>(`/inventory-sync/${id}`, { method: 'DELETE' }),
  );

export const useAdminOrders = (status: OrderStatus | null, page: number) =>
  useAdminQuery<PageOf<AdminOrderDto>>(
    `/orders?${new URLSearchParams({ page: String(page), ...(status && { status }) })}`,
  );
export const useAdminOrder = (id: string) => useAdminQuery<AdminOrderDetailDto>(`/orders/${id}`);
export const useOrderTransition = (id: string) =>
  useAdminMutation(
    (
      body:
        | { status: 'shipped'; trackingCode: string }
        | { status: 'preparing' | 'delivered' | 'canceled' },
    ) => adminRequest<AdminOrderDto>(`/orders/${id}/transitions`, { method: 'POST', body }),
  );

export const useCoupons = () => useAdminQuery<CouponDto[]>('/coupons');
export const useSaveCoupon = () => useSave<unknown, CouponDto>('/coupons');
export const useDeleteCoupon = () => useDelete('/coupons');

export const useAdminPosts = () => useAdminQuery<PostDto[]>('/posts');
export const useSavePost = () => useSave<unknown, PostDto>('/posts');
export const useDeletePost = () => useDelete('/posts');

export const useAdminPages = () => useAdminQuery<PageDto[]>('/pages');
export const useSavePage = (slug: string) =>
  useAdminMutation((body: unknown) =>
    adminRequest<PageDto>(`/pages/${slug}`, { method: 'PUT', body }),
  );

export const useSettings = () => useAdminQuery<StoreSettingsDto>('/settings');
export const useSaveSettings = () =>
  useAdminMutation((body: unknown) =>
    adminRequest<StoreSettingsDto>('/settings', { method: 'PUT', body }),
  );

export const useSubscribers = () => useAdminQuery<SubscriberDto[]>('/subscribers');
export const useDeleteSubscriber = () => useDelete('/subscribers');
