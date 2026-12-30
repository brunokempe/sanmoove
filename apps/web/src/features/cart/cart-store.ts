import { createPersistentStore } from '../../shared/lib/persistent-store.ts';
import { parseCart } from './cart-model.ts';

export const cartStore = createPersistentStore('sanmoove:cart', parseCart);

/** CEP de entrega, lembrado para calcular o frete em todas as telas. */
export const postalCodeStore = createPersistentStore('sanmoove:cep', (stored) =>
  typeof stored === 'string' && /^\d{8}$/.test(stored) ? stored : null,
);
