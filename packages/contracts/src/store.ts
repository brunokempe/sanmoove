import { z } from 'zod';
import { cents, email, postalCode } from './primitives.ts';

const optionalText = (max: number) => z.string().trim().max(max);

export const storeSettingsInput = z.object({
  heroTitle: z.string().trim().min(2, 'Informe a chamada').max(60),
  heroSubtitle: optionalText(160),
  announcement: optionalText(120),
  whatsapp: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .pipe(z.string().regex(/^(\d{10,13})?$/, 'Informe o número com DDD')),
  /** Aceita o link do perfil ou o @usuario e guarda só o nome de usuário. */
  instagram: z
    .string()
    .trim()
    .transform((value) =>
      value
        .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
        .replace(/^@/, '')
        .replace(/[/?#].*$/, ''),
    )
    .pipe(z.string().regex(/^[\w.]{0,30}$/, 'Informe o link ou o @ do perfil')),
  contactEmail: z.union([z.literal(''), email]),
  companyName: optionalText(120),
  cnpj: optionalText(20),
  companyAddress: optionalText(200),
  originPostalCode: postalCode,
  freeShippingMinCents: cents.nullable(),
  /** Cidade com entrega e retirada grátis; vazio desliga a regra. */
  localCity: optionalText(60),
  localPostalCodeStart: postalCode,
  localPostalCodeEnd: postalCode,
  handlingDays: z.number().int().min(0).max(30),
  maxInstallments: z.number().int().min(1).max(12),
  minInstallmentCents: cents.min(500, 'A parcela mínima é R$ 5,00'),
});
export type StoreSettingsDto = z.output<typeof storeSettingsInput>;

export interface PublicStoreDto extends StoreSettingsDto {
  payment: { provider: 'stone' | 'fake'; publicKey: string | null };
  googleSignIn: boolean;
  /** `false` enquanto a loja for só vitrine: a compra acontece pelo WhatsApp. */
  salesOpen: boolean;
}

export const loginInput = z.object({
  email,
  password: z.string().min(1, 'Informe a senha').max(200),
});
export interface AdminDto {
  email: string;
}
export interface DashboardDto {
  ordersToPrepare: number;
  ordersPreparing: number;
  ordersAwaitingPayment: number;
  paidLast30DaysCents: number;
  lowStock: {
    productId: string;
    productName: string;
    size: string;
    color: string;
    stock: number;
  }[];
}
