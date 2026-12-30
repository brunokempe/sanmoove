import type { StoreSettings } from './store-settings.ts';

export type ShippingKind = 'carrier' | 'local_delivery' | 'pickup';

export interface ShippingOption {
  kind: ShippingKind;
  serviceId: string;
  carrier: string;
  label: string;
  priceCents: number;
  estimatedDays: number;
}

/**
 * Aplica as regras da loja às cotações: soma o prazo de separação e, quando a compra
 * atinge o mínimo, zera o preço da opção mais barata.
 */
export function applyShippingRules(
  options: ShippingOption[],
  merchandiseCents: number,
  { freeShippingMinCents, handlingDays }: StoreSettings,
): ShippingOption[] {
  const sorted = options
    .map((option) => ({ ...option, estimatedDays: option.estimatedDays + handlingDays }))
    .sort((a, b) => a.priceCents - b.priceCents);
  const [cheapest, ...others] = sorted;
  if (!cheapest) return [];
  const isFree = freeShippingMinCents !== null && merchandiseCents >= freeShippingMinCents;
  return isFree ? [{ ...cheapest, priceCents: 0 }, ...others] : sorted;
}

const STORE_NAME = 'SanMoove';
const LOCAL_DELIVERY_DAYS = 1;

/** Na cidade da loja, a entrega e a retirada são gratuitas; fora dela, retorna `null`. */
export function localShippingOptions(
  postalCode: string,
  { localCity, localPostalCodeStart, localPostalCodeEnd, handlingDays }: StoreSettings,
): ShippingOption[] | null {
  const isLocal = postalCode >= localPostalCodeStart && postalCode <= localPostalCodeEnd;
  if (!localCity || !isLocal) return null;
  return [
    {
      kind: 'local_delivery',
      serviceId: 'local-delivery',
      carrier: STORE_NAME,
      label: `Entrega em ${localCity}`,
      priceCents: 0,
      estimatedDays: handlingDays + LOCAL_DELIVERY_DAYS,
    },
    {
      kind: 'pickup',
      serviceId: 'pickup',
      carrier: STORE_NAME,
      label: 'Retirada na loja',
      priceCents: 0,
      estimatedDays: Math.max(1, handlingDays),
    },
  ];
}
