import { z } from 'zod';
import { email, imageUrl, slug } from './primitives.ts';

export const PAGE_SLUGS = [
  'sobre',
  'contato',
  'trocas-e-devolucoes',
  'politica-de-privacidade',
  'termos-de-uso',
] as const;
export type PageSlug = (typeof PAGE_SLUGS)[number];

export const pageInput = z.object({
  title: z.string().trim().min(2, 'Informe o título').max(120),
  body: z.string().max(50_000),
});
export interface PageDto extends z.infer<typeof pageInput> {
  slug: PageSlug;
  updatedAt: string;
}

export const postInput = z.object({
  slug,
  title: z.string().trim().min(2, 'Informe o título').max(120),
  excerpt: z.string().trim().min(10, 'Escreva um resumo').max(180),
  body: z.string().min(1, 'Escreva o conteúdo').max(50_000),
  coverUrl: imageUrl.nullable(),
  published: z.boolean(),
});
export type PostInput = z.infer<typeof postInput>;
export interface PostDto extends PostInput {
  id: string;
  publishedAt: string | null;
}

export const newsletterInput = z.object({
  email,
  consent: z.literal(true, 'É preciso aceitar para receber as novidades'),
});
export interface SubscriberDto {
  email: string;
  subscribedAt: string;
}
