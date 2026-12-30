import { z } from 'zod';

export const cents = z.number().int().nonnegative();
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use letras minúsculas, números e hífens');
export const postalCode = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().length(8, 'Informe um CEP com 8 dígitos'));
export const imageUrl = z.string().regex(/^\/uploads\/[\w.-]+$/, 'Envie a imagem pelo painel');
export const email = z.email('Informe um e-mail válido').max(120).toLowerCase();

export interface PageOf<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiErrorBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}
