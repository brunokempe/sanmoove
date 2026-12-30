import {
  addressInput,
  customerInput,
  type AccountDto,
  type LastDeliveryDto,
  type LocatedAddressDto,
  type PaymentMethod,
} from '@sanmoove/contracts';
import { z } from 'zod';
import { cardInput } from './card-tokenizer.ts';

const delivery = {
  customer: customerInput,
  address: addressInput,
  shippingServiceId: z.string().min(1, 'Escolha a forma de entrega'),
};

/** Os dados do cartão só são exigidos quando ele é a forma de pagamento escolhida. */
export const checkoutSchema = z.discriminatedUnion('method', [
  z.object({ ...delivery, method: z.literal('pix') }),
  z.object({ ...delivery, method: z.literal('boleto') }),
  z.object({
    ...delivery,
    method: z.literal('credit_card'),
    installments: z.number().int(),
    card: cardInput,
  }),
]);
export type ValidCheckout = z.output<typeof checkoutSchema>;

export interface CheckoutValues {
  customer: z.input<typeof customerInput>;
  address: Omit<z.input<typeof addressInput>, 'state'> & { state: string };
  shippingServiceId: string;
  method: PaymentMethod;
  installments: number;
  card: z.input<typeof cardInput>;
}

const onlyDigits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);

export const maskCpf = (value: string) =>
  onlyDigits(value, 11)
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');
export const maskPhone = (value: string) =>
  onlyDigits(value, 11)
    .replace(/^(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{4,5})(\d{4})$/, '$1-$2');
export const maskExpiry = (value: string) => onlyDigits(value, 4).replace(/^(\d{2})(\d)/, '$1/$2');
export const maskCardNumber = (value: string) =>
  onlyDigits(value, 19).replace(/(\d{4})(?=\d)/g, '$1 ');

export interface KnownBuyer {
  account: AccountDto | null;
  lastDelivery: LastDeliveryDto['lastDelivery'];
  /** Cidade do CEP que a pessoa já tinha informado na loja. */
  location: LocatedAddressDto | null;
}

const EMPTY_ADDRESS: CheckoutValues['address'] = {
  postalCode: '',
  street: '',
  number: '',
  complement: '',
  district: '',
  city: '',
  state: '',
};

/** Completa o endereço com o que o CEP informa, sem apagar o que foi digitado. */
export const locateAddress = (
  address: CheckoutValues['address'],
  found: LocatedAddressDto | null | undefined,
): CheckoutValues['address'] =>
  found
    ? {
        ...address,
        city: found.city,
        state: found.state,
        street: found.street || address.street,
        district: found.district || address.district,
      }
    : address;

/** Repete o endereço da última compra, a menos que a pessoa tenha informado outro CEP na loja. */
function initialAddress(postalCode: string | null, { lastDelivery, location }: KnownBuyer) {
  const previous = lastDelivery?.address;
  if (previous && (!postalCode || postalCode === previous.postalCode)) return previous;
  return locateAddress({ ...EMPTY_ADDRESS, postalCode: postalCode ?? '' }, location);
}

function initialCustomer({ account, lastDelivery }: KnownBuyer): CheckoutValues['customer'] {
  if (!lastDelivery) {
    return { name: account?.name ?? '', email: account?.email ?? '', cpf: '', phone: '' };
  }
  const { name, email, cpf, phone } = lastDelivery.customer;
  return { name, email, cpf: maskCpf(cpf), phone: maskPhone(phone) };
}

export const initialCheckout = (postalCode: string | null, buyer: KnownBuyer): CheckoutValues => ({
  customer: initialCustomer(buyer),
  address: initialAddress(postalCode, buyer),
  shippingServiceId: '',
  method: 'pix',
  installments: 1,
  card: { number: '', holderName: '', expiry: '', cvv: '' },
});
