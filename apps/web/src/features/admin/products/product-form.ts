import type { ProductDto, ProductInput } from '@sanmoove/contracts';

export type VariantValues = ProductInput['variants'][number] & { key: string };
export type ProductValues = Omit<ProductInput, 'variants'> & { variants: VariantValues[] };

const newKey = () => crypto.randomUUID();

/** A próxima variação repete a cor da anterior: o comum é cadastrar vários tamanhos da mesma cor. */
export const nextVariant = (previous?: VariantValues): VariantValues => ({
  key: newKey(),
  sku: '',
  size: '',
  color: previous?.color ?? '',
  colorHex: previous?.colorHex ?? '#1e1e24',
  stock: 0,
});

export const emptyProduct = (): ProductValues => ({
  slug: '',
  name: '',
  description: '',
  lines: [],
  audiences: ['feminino'],
  priceCents: 0,
  compareAtPriceCents: null,
  images: [],
  weightGrams: 300,
  heightCm: 4,
  widthCm: 20,
  lengthCm: 28,
  active: true,
  featured: false,
  variants: [nextVariant()],
});

export const toValues = ({ variants, ...product }: ProductDto): ProductValues => ({
  ...product,
  variants: variants.map((variant) => ({
    ...variant,
    key: variant.id,
    loadedStock: variant.stock,
  })),
});
