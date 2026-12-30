import { expect, it } from 'vitest';
import {
  checkoutSchema,
  initialCheckout,
  locateAddress,
  maskCardNumber,
  maskCpf,
  maskExpiry,
  maskPhone,
} from './checkout-form.ts';

it('formata os campos enquanto a pessoa digita', () => {
  expect(['529', '5299', '5299822', '52998224725'].map(maskCpf)).toEqual([
    '529',
    '529.9',
    '529.982.2',
    '529.982.247-25',
  ]);
  expect(maskPhone('11912345678')).toBe('(11) 91234-5678');
  expect(maskPhone('1133334444')).toBe('(11) 3333-4444');
  expect(maskExpiry('1228')).toBe('12/28');
  expect(maskCardNumber('4000000000000010')).toBe('4000 0000 0000 0010');
});

it('só exige o cartão quando ele foi escolhido', () => {
  const initial = initialCheckout('01310100', {
    account: null,
    lastDelivery: null,
    location: null,
  });
  const filled = {
    ...initial,
    customer: {
      name: 'Ana Souza',
      email: 'ana@example.com',
      cpf: '52998224725',
      phone: '11912345678',
    },
    address: {
      ...initial.address,
      street: 'Av. Paulista',
      number: '1',
      district: 'Centro',
      city: 'São Paulo',
      state: 'SP',
    },
    shippingServiceId: 'pac',
  };
  expect(checkoutSchema.safeParse(filled).success).toBe(true);
  expect(checkoutSchema.safeParse({ ...filled, method: 'credit_card' }).success).toBe(false);
});

it('preenche com a última compra, respeitando outro CEP já informado', () => {
  const account = { name: 'Ana', email: 'ana@example.com' };
  const lastDelivery = {
    customer: { name: 'Ana Souza', email: 'a@b.com', cpf: '52998224725', phone: '11912345678' },
    address: {
      postalCode: '01310100',
      street: 'Av. Paulista',
      number: '1',
      complement: '',
      district: 'Centro',
      city: 'São Paulo',
      state: 'SP' as const,
    },
  };
  expect(
    initialCheckout(null, { account, lastDelivery: null, location: null }).customer,
  ).toMatchObject(account);
  const repeated = initialCheckout(null, { account, lastDelivery, location: null });
  expect(repeated.customer.cpf).toBe('529.982.247-25');
  expect(repeated.address.street).toBe('Av. Paulista');
  const elsewhere = initialCheckout('20040002', { account, lastDelivery, location: null });
  expect(elsewhere.address).toMatchObject({ postalCode: '20040002', street: '' });
});

it('completa a cidade pelo CEP sem apagar a rua digitada', () => {
  const typed = {
    ...initialCheckout('13890000', { account: null, lastDelivery: null, location: null }).address,
    street: 'Rua A',
  };
  const found = { city: 'Águas da Prata', state: 'SP', street: '', district: '' };
  expect(locateAddress(typed, found)).toMatchObject({
    city: 'Águas da Prata',
    state: 'SP',
    street: 'Rua A',
  });
  expect(locateAddress(typed, null)).toEqual(typed);
});
