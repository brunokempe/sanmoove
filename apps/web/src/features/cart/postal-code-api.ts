import type { PostalCodeDto } from '@sanmoove/contracts';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/api/http.ts';

const POSTAL_CODE_LENGTH = 8;

export const postalCodeQuery = (postalCode: string) =>
  queryOptions({
    queryKey: ['postal-code', postalCode],
    queryFn: () => request<PostalCodeDto>(`/postal-codes/${postalCode}`),
    enabled: postalCode.length === POSTAL_CODE_LENGTH,
    staleTime: Infinity,
    // Mostrar a cidade é uma ajuda: se a consulta falhar, a compra segue sem ela.
    retry: false,
  });

export const usePostalCode = (postalCode: string | null) =>
  useQuery(postalCodeQuery(postalCode ?? ''));

/** Texto para mostrar junto do campo de CEP. */
export function usePostalCodeHint(postalCode: string): string | undefined {
  const { data } = usePostalCode(postalCode);
  if (!data) return undefined;
  if (!data.address) return 'Não encontramos esse CEP. Confira os números.';
  return `${data.address.city}/${data.address.state}`;
}
