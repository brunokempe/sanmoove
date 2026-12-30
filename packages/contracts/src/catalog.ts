import { z } from 'zod';
import { cents, imageUrl, slug } from './primitives.ts';

export const PRODUCT_LINES = ['fitness', 'ballet', 'natacao', 'praia', 'plus'] as const;
export const AUDIENCES = ['feminino', 'masculino'] as const;
export const PRODUCT_SORTS = ['relevance', 'newest', 'price-asc', 'price-desc'] as const;

export type ProductLine = (typeof PRODUCT_LINES)[number];
export type Audience = (typeof AUDIENCES)[number];
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const LINE_LABELS: Record<ProductLine, string> = {
  fitness: 'Fitness',
  ballet: 'Ballet',
  natacao: 'Natação',
  praia: 'Moda praia',
  plus: 'Moda plus',
};
export const AUDIENCE_LABELS: Record<Audience, string> = {
  feminino: 'Feminino',
  masculino: 'Masculino',
};

export const variantInput = z.object({
  id: z.uuid().optional(),
  sku: z.string().trim().min(1, 'Informe o SKU').max(40),
  size: z.string().trim().min(1, 'Informe o tamanho').max(12),
  color: z.string().trim().min(1, 'Informe a cor').max(40),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Cor inválida'),
  stock: z.number().int().min(0).max(99_999),
  /** Estoque exibido quando o formulário abriu; evita apagar vendas feitas durante a edição. */
  loadedStock: z.number().int().min(0).optional(),
});

export const productInput = z.object({
  slug,
  name: z.string().trim().min(2, 'Informe o nome da peça').max(120),
  description: z.string().trim().max(5000),
  lines: z.array(z.enum(PRODUCT_LINES)).min(1, 'Escolha ao menos uma linha'),
  audiences: z.array(z.enum(AUDIENCES)).min(1, 'Escolha ao menos um público'),
  priceCents: cents.min(1, 'Informe o preço'),
  compareAtPriceCents: cents.nullable(),
  images: z.array(z.object({ url: imageUrl, alt: z.string().trim().max(160) })).max(10),
  weightGrams: z.number().int().min(1).max(30_000),
  heightCm: z.number().int().min(1).max(100),
  widthCm: z.number().int().min(1).max(100),
  lengthCm: z.number().int().min(1).max(100),
  active: z.boolean(),
  featured: z.boolean(),
  variants: z.array(variantInput).min(1, 'Cadastre ao menos uma variação').max(100),
});
export type ProductInput = z.infer<typeof productInput>;

const csv = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(z.enum(values)))
    .optional();

export const productQuery = z.object({
  search: z.string().trim().max(80).optional(),
  line: z.enum(PRODUCT_LINES).optional(),
  audience: csv(AUDIENCES),
  size: z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .optional(),
  color: z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .optional(),
  minPriceCents: z.coerce.number().int().min(0).optional(),
  maxPriceCents: z.coerce.number().int().min(0).optional(),
  onSale: z.stringbool().optional(),
  featured: z.stringbool().optional(),
  sort: z.enum(PRODUCT_SORTS).default('relevance'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});

export interface ProductImageDto {
  url: string;
  alt: string;
}
export interface VariantDto {
  id: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
}
export interface ProductDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  lines: ProductLine[];
  audiences: Audience[];
  priceCents: number;
  compareAtPriceCents: number | null;
  images: ProductImageDto[];
  weightGrams: number;
  heightCm: number;
  widthCm: number;
  lengthCm: number;
  active: boolean;
  featured: boolean;
  variants: VariantDto[];
  createdAt: string;
}
export interface FacetDto {
  value: string;
  count: number;
}
export interface ProductListDto {
  items: ProductDto[];
  total: number;
  page: number;
  pageSize: number;
  facets: { sizes: FacetDto[]; colors: (FacetDto & { hex: string })[]; audiences: FacetDto[] };
}
