import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { TokenGenerator } from '../../application/ports/gateways.ts';

/** Sem 0, O, 1 e I, para o código ser ditado sem confusão. */
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_LENGTH = 8;

export const tokenGenerator: TokenGenerator = {
  id: () => randomUUID(),
  orderCode: () =>
    `SM-${Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')}`,
  token: () => randomBytes(32).toString('base64url'),
  hash: (token) => createHash('sha256').update(token).digest('hex'),
};
