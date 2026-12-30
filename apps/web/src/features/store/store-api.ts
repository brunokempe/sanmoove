import type { PublicStoreDto } from '@sanmoove/contracts';
import { useQuery } from '@tanstack/react-query';
import { request } from '../../shared/api/http.ts';

export const STORE_KEY = ['store'];

export const useStore = () =>
  useQuery({
    queryKey: STORE_KEY,
    queryFn: () => request<PublicStoreDto>('/store'),
    staleTime: 300_000,
  });
