import { Dialog } from '@sanmoove/ui-kit';
import { useState } from 'react';
import { PinIcon } from '../../app/icons.tsx';
import { formatPostalCode } from '../../shared/lib/format.ts';
import styles from './cart.module.css';
import { postalCodeStore } from './cart-store.ts';
import { usePostalCode } from './postal-code-api.ts';
import { PostalCodeForm } from './PostalCodeForm.tsx';

/** CEP no topo da loja: informado uma vez, vale para o frete de todas as peças. */
export function DeliveryLocation() {
  const [open, setOpen] = useState(false);
  const postalCode = postalCodeStore.use();
  const city = usePostalCode(postalCode).data?.address?.city;
  return (
    <>
      <button type="button" className={styles.location} onClick={() => setOpen(true)}>
        <PinIcon />
        <span>
          {postalCode ? `Enviar para ${city ?? formatPostalCode(postalCode)}` : 'Informe seu CEP'}
        </span>
      </button>
      <Dialog open={open} title="Para onde enviamos?" onClose={() => setOpen(false)}>
        <PostalCodeForm onSaved={() => setOpen(false)} />
      </Dialog>
    </>
  );
}
