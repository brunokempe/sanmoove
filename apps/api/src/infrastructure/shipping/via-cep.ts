import { z } from 'zod';
import type { AddressLookup } from '../../application/ports/gateways.ts';

const API_URL = 'https://viacep.com.br/ws';
const TIMEOUT_MS = 4_000;

/** CEP inexistente volta com status 200 e somente o campo `erro`. */
const response = z.union([
  z.object({ erro: z.union([z.literal(true), z.literal('true')]) }),
  z.object({ localidade: z.string(), uf: z.string(), logradouro: z.string(), bairro: z.string() }),
]);

export const viaCep: AddressLookup = {
  async find(postalCode) {
    const reply = await fetch(`${API_URL}/${postalCode}/json/`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!reply.ok) throw new Error(`ViaCEP respondeu ${reply.status}`);
    const data = response.parse(await reply.json());
    if ('erro' in data) return null;
    const { localidade: city, uf: state, logradouro: street, bairro: district } = data;
    return { city, state, street, district };
  },
};
