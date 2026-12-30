export interface StoreSettings {
  heroTitle: string;
  heroSubtitle: string;
  announcement: string;
  whatsapp: string;
  /** Nome de usuário, sem @. */
  instagram: string;
  contactEmail: string;
  companyName: string;
  cnpj: string;
  companyAddress: string;
  originPostalCode: string;
  freeShippingMinCents: number | null;
  /** Cidade com entrega e retirada grátis, reconhecida pela faixa de CEP; vazio desliga a regra. */
  localCity: string;
  localPostalCodeStart: string;
  localPostalCodeEnd: string;
  handlingDays: number;
  maxInstallments: number;
  minInstallmentCents: number;
}

export const DEFAULT_SETTINGS: StoreSettings = {
  heroTitle: 'Movimente-se',
  heroSubtitle: 'Moda para treinar, dançar, nadar e aproveitar o sol.',
  announcement: '',
  whatsapp: '',
  instagram: 'san_moove',
  contactEmail: '',
  companyName: '',
  cnpj: '',
  companyAddress: '',
  originPostalCode: '01001000',
  freeShippingMinCents: null,
  localCity: 'São João da Boa Vista',
  localPostalCodeStart: '13870000',
  localPostalCodeEnd: '13879999',
  handlingDays: 2,
  maxInstallments: 6,
  minInstallmentCents: 3000,
};

/** Quantas parcelas sem juros este total permite. */
export function allowedInstallments(
  totalCents: number,
  { maxInstallments, minInstallmentCents }: StoreSettings,
): number {
  return Math.min(maxInstallments, Math.max(1, Math.floor(totalCents / minInstallmentCents)));
}
