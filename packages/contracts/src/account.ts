import { z } from 'zod';
import type { AddressDto, CustomerDto } from './checkout.ts';
import { email } from './primitives.ts';

export const registerInput = z.object({
  name: z.string().trim().min(2, 'Informe seu nome').max(64),
  email,
  password: z.string().min(8, 'Use ao menos 8 caracteres').max(200),
});

/** Só aceita endereços da própria loja, para o login nunca levar a pessoa a outro site. */
export const internalPath = z
  .string()
  .regex(/^\/(?![/\\])[^\\\s]*$/)
  .catch('/');

export interface AccountDto {
  name: string;
  email: string;
}
/** `account` é `null` para quem não entrou; isso é esperado, não um erro. */
export interface AccountSessionDto {
  account: AccountDto | null;
}
/** Dados da última compra, para a pessoa não digitar tudo de novo. */
export interface LastDeliveryDto {
  lastDelivery: { customer: CustomerDto; address: AddressDto } | null;
}
