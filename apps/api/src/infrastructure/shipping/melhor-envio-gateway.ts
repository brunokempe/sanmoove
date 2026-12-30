import { z } from 'zod';
import type { Parcel, ShippingGateway } from '../../application/ports/gateways.ts';

const TIMEOUT_MS = 10_000;

/** Serviços que não atendem o trecho voltam sem preço; eles são descartados. */
const quoteResponse = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    custom_price: z.coerce.number().optional(),
    custom_delivery_time: z.number().optional(),
    company: z.object({ name: z.string() }),
  }),
);

const toProduct = (parcel: Parcel) => ({
  id: parcel.id,
  width: parcel.widthCm,
  height: parcel.heightCm,
  length: parcel.lengthCm,
  weight: parcel.weightGrams / 1000,
  insurance_value: parcel.unitPriceCents / 100,
  quantity: parcel.quantity,
});

interface Options {
  baseUrl: string;
  token: string;
  contact: string;
}

/** Cota Correios e transportadoras (Jadlog e outras) em uma única chamada. */
export function makeMelhorEnvioGateway({ baseUrl, token, contact }: Options): ShippingGateway {
  return {
    async quote({ from, to, parcels }) {
      const response = await fetch(new URL('/api/v2/me/shipment/calculate', baseUrl), {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'user-agent': `SanMoove (${contact})`,
        },
        body: JSON.stringify({
          from: { postal_code: from },
          to: { postal_code: to },
          products: parcels.map(toProduct),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`Melhor Envio respondeu ${response.status}`);
      return quoteResponse.parse(await response.json()).flatMap((service) => {
        if (service.custom_price === undefined || service.custom_delivery_time === undefined)
          return [];
        return [
          {
            kind: 'carrier' as const,
            serviceId: String(service.id),
            carrier: service.company.name,
            label: service.name,
            priceCents: Math.round(service.custom_price * 100),
            estimatedDays: service.custom_delivery_time,
          },
        ];
      });
    },
  };
}
