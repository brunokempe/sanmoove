import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { PasswordHasher } from '../../application/ports/gateways.ts';

interface ScryptOptions {
  N: number;
  r: number;
  p: number;
  maxmem: number;
}

const derive = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);
const KEY_LENGTH = 64;
const STRONG_COST = 2 ** 17;

/** O custo alto é o que torna inviável descobrir senhas por tentativa; só os testes usam um menor. */
export function makeScryptHasher(cost = STRONG_COST): PasswordHasher {
  const options = { N: cost, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
  return {
    async hash(password) {
      const salt = randomBytes(16);
      const key = await derive(password, salt, KEY_LENGTH, options);
      return `${salt.toString('hex')}:${key.toString('hex')}`;
    },
    async verify(password, hash) {
      const [salt = '', key = ''] = hash.split(':');
      const expected = Buffer.from(key, 'hex');
      const actual = await derive(password, Buffer.from(salt, 'hex'), KEY_LENGTH, options);
      return expected.length === actual.length && timingSafeEqual(expected, actual);
    },
  };
}
