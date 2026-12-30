import type { ProductDto, ProductListDto } from '@sanmoove/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/api/http.ts';

export const useProducts = (query: string) =>
  useQuery({
    queryKey: ['products', query],
    queryFn: () => request<ProductListDto>(`/products?${query}`),
    placeholderData: keepPreviousData,
  });

export const useProduct = (slug: string) =>
  useQuery({
    queryKey: ['product', slug],
    queryFn: () => request<ProductDto>(`/products/${encodeURIComponent(slug)}`),
  });
