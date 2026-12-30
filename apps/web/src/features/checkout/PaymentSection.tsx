import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethod,
  type PublicStoreDto,
} from '@sanmoove/contracts';
import { Alert, Card, SelectField, TextField } from '@sanmoove/ui-kit';
import { installmentOptions } from '../store/installments.ts';
import { maskCardNumber, maskExpiry } from './checkout-form.ts';
import styles from './checkout.module.css';
import type { SectionProps } from './DeliverySections.tsx';

const DESCRIPTIONS: Record<PaymentMethod, string> = {
  pix: 'Aprovação na hora. O código vale por 1 hora.',
  credit_card: 'Parcele sem juros.',
  boleto: 'Vence em 3 dias. O envio começa depois da compensação.',
};

interface PaymentSectionProps extends SectionProps {
  store: PublicStoreDto;
  totalCents: number;
}

export function PaymentSection({ store, totalCents, ...section }: PaymentSectionProps) {
  const { values, onChange } = section;
  return (
    <Card className={styles.section}>
      <h2>Pagamento</h2>
      {store.payment.provider === 'fake' && (
        <Alert>
          Ambiente de teste: nenhuma cobrança é feita. Cartões com final 0002 são recusados.
        </Alert>
      )}
      <div className={styles.choices}>
        {PAYMENT_METHODS.map((method) => (
          <label key={method} className={styles.choice}>
            <input
              type="radio"
              name="payment"
              checked={values.method === method}
              onChange={() => onChange({ method })}
            />
            <span>
              {PAYMENT_METHOD_LABELS[method]}
              <small>{DESCRIPTIONS[method]}</small>
            </span>
          </label>
        ))}
      </div>
      {values.method === 'credit_card' && (
        <CardFields {...section} options={installmentOptions(totalCents, store)} />
      )}
    </Card>
  );
}

interface CardFieldsProps extends SectionProps {
  options: ReturnType<typeof installmentOptions>;
}

function CardFields({
  values: { card, installments },
  errors,
  onChange,
  options,
}: CardFieldsProps) {
  const set = (changes: Partial<typeof card>) => onChange({ card: { ...card, ...changes } });
  return (
    <div className={styles.fields}>
      <TextField
        className={styles.wide}
        label="Número do cartão"
        inputMode="numeric"
        autoComplete="cc-number"
        value={card.number}
        error={errors['card.number']}
        onChange={(event) => set({ number: maskCardNumber(event.target.value) })}
      />
      <TextField
        className={styles.wide}
        label="Nome impresso no cartão"
        autoComplete="cc-name"
        value={card.holderName}
        error={errors['card.holderName']}
        onChange={(event) => set({ holderName: event.target.value })}
      />
      <TextField
        label="Validade"
        inputMode="numeric"
        autoComplete="cc-exp"
        placeholder="MM/AA"
        value={card.expiry}
        error={errors['card.expiry']}
        onChange={(event) => set({ expiry: maskExpiry(event.target.value) })}
      />
      <TextField
        label="Código de segurança"
        inputMode="numeric"
        autoComplete="cc-csc"
        maxLength={4}
        value={card.cvv}
        error={errors['card.cvv']}
        onChange={(event) => set({ cvv: event.target.value.replace(/\D/g, '') })}
      />
      <SelectField
        className={styles.wide}
        label="Parcelas"
        value={installments}
        onChange={(event) => onChange({ installments: Number(event.target.value) })}
      >
        {options.map((option) => (
          <option key={option.installments} value={option.installments}>
            {option.label}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
