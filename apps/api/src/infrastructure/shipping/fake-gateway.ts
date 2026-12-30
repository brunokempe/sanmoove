import type { ShippingGateway } from '../../application/ports/gateways.ts';

/** Preços fictícios para desenvolvimento, que variam com o peso e a distância entre as regiões do CEP. */
export function makeFakeShippingGateway(): ShippingGateway {
  return {
    async quote({ from, to, parcels }) {
      const kilos =
        parcels.reduce((total, { weightGrams, quantity }) => total + weightGrams * quantity, 0) /
        1000;
      const distance = Math.abs(Number(from[0]) - Number(to[0]));
      const base = 1490 + distance * 320 + Math.ceil(kilos) * 180;
      return [
        {
          kind: 'carrier',
          serviceId: 'fake-pac',
          carrier: 'Correios',
          label: 'PAC',
          priceCents: base,
          estimatedDays: 4 + distance,
        },
        {
          kind: 'carrier',
          serviceId: 'fake-sedex',
          carrier: 'Correios',
          label: 'SEDEX',
          priceCents: base * 2,
          estimatedDays: 1 + Math.ceil(distance / 2),
        },
        {
          kind: 'carrier',
          serviceId: 'fake-carrier',
          carrier: 'Transportadora',
          label: 'Econômico',
          priceCents: base + 350,
          estimatedDays: 3 + distance,
        },
      ];
    },
  };
}
