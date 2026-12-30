import type { PublicStoreDto } from '@sanmoove/contracts';
import { z } from 'zod';

const digits = (value: string) => value.replace(/\D/g, '');

export const cardInput = z.object({
  number: z
    .string()
    .transform(digits)
    .pipe(z.string().min(13, 'Confira o número do cartão').max(19)),
  holderName: z.string().trim().min(3, 'Informe o nome impresso no cartão'),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use o formato MM/AA'),
  cvv: z.string().regex(/^\d{3,4}$/, 'Confira o código de segurança'),
});
export type Card = z.output<typeof cardInput>;

const TOKENS_URL = 'https://api.pagar.me/core/v5/tokens';
const FAKE_DECLINED_SUFFIX = '0002';
const GENERIC_ERROR = 'Não conseguimos validar o cartão. Confira os dados e tente de novo.';

/**
 * Troca os dados do cartão por um código de uso único, direto com a Stone.
 * Os dados do cartão nunca são enviados à API da loja nem guardados no navegador.
 */
export async function tokenizeCard(
  card: Card,
  { provider, publicKey }: PublicStoreDto['payment'],
): Promise<string> {
  if (provider === 'fake')
    return card.number.endsWith(FAKE_DECLINED_SUFFIX) ? 'fake_declined' : 'fake_approved';
  const [month, year] = card.expiry.split('/');
  const response = await fetch(`${TOKENS_URL}?${new URLSearchParams({ appId: publicKey ?? '' })}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      type: 'card',
      card: {
        number: card.number,
        holder_name: card.holderName,
        exp_month: Number(month),
        exp_year: Number(year),
        cvv: card.cvv,
      },
    }),
  }).catch(() => null);
  const token = response?.ok ? z.object({ id: z.string() }).safeParse(await response.json()) : null;
  if (!token?.success) throw new Error(GENERIC_ERROR);
  return token.data.id;
}
