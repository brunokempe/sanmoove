import type { ShippingOptionDto } from '@sanmoove/contracts';
import { pluralize } from '../../shared/lib/format.ts';
import { useStore } from '../store/store-api.ts';

/** "Correios PAC" para transportadoras; entrega própria e retirada já dizem tudo no nome. */
export const shippingName = ({ kind, carrier, label }: ShippingOptionDto) =>
  kind === 'local_delivery' || kind === 'pickup' ? label : `${carrier} ${label}`;

export function ShippingLabel({ option }: { option: ShippingOptionDto }) {
  const time = `até ${pluralize(option.estimatedDays, 'dia útil', 'dias úteis')}`;
  return (
    <span>
      {shippingName(option)}
      <small>{option.kind === 'pickup' ? `pronto em ${time}` : time}</small>
      {option.kind === 'pickup' && (
        <small>
          <PickupAddress />
        </small>
      )}
    </span>
  );
}

export function PickupAddress() {
  const { data: store } = useStore();
  return store?.companyAddress || 'Combine o local e o horário com a loja.';
}
