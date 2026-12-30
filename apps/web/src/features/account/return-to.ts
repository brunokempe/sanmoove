import { internalPath } from '@sanmoove/contracts';
import { useSearchParams } from 'react-router';

const PARAM = 'voltar';

/** Endereço com a lembrança de para onde voltar depois de entrar. */
export const withReturn = (path: string, returnTo: string) =>
  returnTo === '/' ? path : `${path}?${new URLSearchParams({ [PARAM]: returnTo })}`;

export function useReturnTo(): string {
  const [params] = useSearchParams();
  return internalPath.parse(params.get(PARAM));
}
