import { BRAZILIAN_STATES, type CartQuoteDto } from '@sanmoove/contracts';
import { Card, SelectField, Spinner, TextField } from '@sanmoove/ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { formatPostalCode } from '../../shared/lib/format.ts';
import type { FormSetter } from '../../shared/lib/use-form.ts';
import { postalCodeQuery, usePostalCodeHint } from '../cart/postal-code-api.ts';
import { shippingPrice } from '../cart/ShippingEstimate.tsx';
import { ShippingLabel } from '../cart/ShippingLabel.tsx';
import { locateAddress, maskCpf, maskPhone, type CheckoutValues } from './checkout-form.ts';
import styles from './checkout.module.css';

export interface SectionProps {
  values: CheckoutValues;
  errors: Record<string, string>;
  onChange: FormSetter<CheckoutValues>;
}

export function CustomerSection({ values: { customer }, errors, onChange }: SectionProps) {
  const set = (changes: Partial<typeof customer>) =>
    onChange({ customer: { ...customer, ...changes } });
  return (
    <Card className={styles.section}>
      <h2>Seus dados</h2>
      <div className={styles.fields}>
        <TextField
          className={styles.wide}
          label="Nome completo"
          autoComplete="name"
          value={customer.name}
          error={errors['customer.name']}
          onChange={(event) => set({ name: event.target.value })}
        />
        <TextField
          className={styles.wide}
          label="E-mail"
          type="email"
          autoComplete="email"
          value={customer.email}
          error={errors['customer.email']}
          onChange={(event) => set({ email: event.target.value })}
        />
        <TextField
          label="CPF"
          inputMode="numeric"
          value={customer.cpf}
          error={errors['customer.cpf']}
          onChange={(event) => set({ cpf: maskCpf(event.target.value) })}
        />
        <TextField
          label="Celular com DDD"
          type="tel"
          autoComplete="tel-national"
          value={customer.phone}
          error={errors['customer.phone']}
          onChange={(event) => set({ phone: maskPhone(event.target.value) })}
        />
      </div>
    </Card>
  );
}

export function AddressSection({ values: { address }, errors, onChange }: SectionProps) {
  const queryClient = useQueryClient();
  const postalCodeHint = usePostalCodeHint(address.postalCode);
  const set = (changes: Partial<typeof address>) =>
    onChange({ address: { ...address, ...changes } });

  /** O CEP completo refaz a cotação e preenche a cidade; a entrega escolhida antes deixa de valer. */
  async function changePostalCode(typed: string) {
    const digits = typed.replace(/\D/g, '').slice(0, 8);
    onChange({ address: { ...address, postalCode: digits }, shippingServiceId: '' });
    if (digits.length !== 8) return;
    const found = await queryClient.fetchQuery(postalCodeQuery(digits)).catch(() => null);
    // A pessoa pode ter mudado o CEP enquanto a consulta acontecia.
    onChange(({ address: current }) =>
      current.postalCode === digits ? { address: locateAddress(current, found?.address) } : {},
    );
  }

  return (
    <Card className={styles.section}>
      <h2>Endereço de entrega</h2>
      <div className={styles.fields}>
        <TextField
          label="CEP"
          inputMode="numeric"
          autoComplete="postal-code"
          value={formatPostalCode(address.postalCode)}
          error={errors['address.postalCode']}
          hint={postalCodeHint}
          onChange={(event) => changePostalCode(event.target.value)}
        />
        <TextField
          className={styles.wide}
          label="Rua ou avenida"
          value={address.street}
          error={errors['address.street']}
          onChange={(event) => set({ street: event.target.value })}
        />
        <TextField
          label="Número"
          value={address.number}
          error={errors['address.number']}
          onChange={(event) => set({ number: event.target.value })}
        />
        <TextField
          label="Complemento (opcional)"
          value={address.complement}
          error={errors['address.complement']}
          onChange={(event) => set({ complement: event.target.value })}
        />
        <TextField
          className={styles.wide}
          label="Bairro"
          value={address.district}
          error={errors['address.district']}
          onChange={(event) => set({ district: event.target.value })}
        />
        <TextField
          label="Cidade"
          autoComplete="address-level2"
          value={address.city}
          error={errors['address.city']}
          onChange={(event) => set({ city: event.target.value })}
        />
        <SelectField
          label="Estado"
          autoComplete="address-level1"
          value={address.state}
          error={errors['address.state']}
          onChange={(event) => set({ state: event.target.value })}
        >
          <option value="">Escolha</option>
          {BRAZILIAN_STATES.map((state) => (
            <option key={state}>{state}</option>
          ))}
        </SelectField>
      </div>
    </Card>
  );
}

interface ShippingSectionProps extends SectionProps {
  quote: CartQuoteDto;
  isQuoting: boolean;
}

export function ShippingSection({
  values,
  errors,
  onChange,
  quote,
  isQuoting,
}: ShippingSectionProps) {
  const hasPostalCode = values.address.postalCode.length === 8;
  return (
    <Card className={styles.section}>
      <h2>Entrega</h2>
      {!hasPostalCode && <p>Informe o CEP para ver as opções.</p>}
      {hasPostalCode && isQuoting && (
        <p>
          <Spinner label={null} /> Calculando o frete…
        </p>
      )}
      {hasPostalCode && !isQuoting && (
        <>
          {quote.shippingError && <p className={styles.error}>{quote.shippingError}</p>}
          <div className={styles.choices}>
            {quote.shippingOptions.map((option) => (
              <label key={option.serviceId} className={styles.choice}>
                <input
                  type="radio"
                  name="shipping"
                  checked={values.shippingServiceId === option.serviceId}
                  onChange={() => onChange({ shippingServiceId: option.serviceId })}
                />
                <ShippingLabel option={option} />
                <strong>{shippingPrice(option.priceCents)}</strong>
              </label>
            ))}
          </div>
        </>
      )}
      {errors.shippingServiceId && <p className={styles.error}>{errors.shippingServiceId}</p>}
    </Card>
  );
}
