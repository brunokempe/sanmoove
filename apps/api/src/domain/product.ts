import { DomainError } from './errors.ts';

export type ProductLine = 'fitness' | 'ballet' | 'natacao' | 'praia' | 'plus';
export type Audience = 'feminino' | 'masculino';

export interface Variant {
  id: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  lines: ProductLine[];
  audiences: Audience[];
  priceCents: number;
  compareAtPriceCents: number | null;
  images: { url: string; alt: string }[];
  weightGrams: number;
  heightCm: number;
  widthCm: number;
  lengthCm: number;
  active: boolean;
  featured: boolean;
  variants: Variant[];
  createdAt: string;
}

const hasDuplicates = (values: string[]) => new Set(values).size !== values.length;

export function assertValidProduct(product: Product): void {
  if (product.compareAtPriceCents !== null && product.compareAtPriceCents <= product.priceCents) {
    throw new DomainError(
      'invalid',
      'invalid_compare_price',
      'O preço "de" precisa ser maior que o preço atual.',
    );
  }
  if (hasDuplicates(product.variants.map(({ size, color }) => `${size}|${color}`.toLowerCase()))) {
    throw new DomainError(
      'invalid',
      'duplicated_variant',
      'Há variações repetidas com o mesmo tamanho e cor.',
    );
  }
  if (hasDuplicates(product.variants.map(({ sku }) => sku.toLowerCase()))) {
    throw new DomainError('invalid', 'duplicated_sku', 'Há variações com o mesmo SKU.');
  }
}
