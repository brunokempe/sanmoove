import { notFound } from '../../domain/errors.ts';
import { assertValidProduct, type Product, type Variant } from '../../domain/product.ts';
import type { Clock, TokenGenerator } from '../ports/gateways.ts';
import type { ProductFilter, ProductRepository } from '../ports/repositories.ts';

export type ProductCommand = Omit<Product, 'id' | 'createdAt' | 'variants'> & {
  variants: (Omit<Variant, 'id'> & { id?: string | undefined; loadedStock?: number | undefined })[];
};

interface Dependencies {
  products: ProductRepository;
  tokens: TokenGenerator;
  clock: Clock;
}

export function makeCatalogService({ products, tokens, clock }: Dependencies) {
  async function getById(id: string): Promise<Product> {
    const product = await products.findById(id);
    if (!product) throw notFound('Peça');
    return product;
  }

  async function persist(
    identity: Pick<Product, 'id' | 'createdAt'>,
    command: ProductCommand,
    currentVariants: Variant[],
  ) {
    const knownIds = new Set(currentVariants.map(({ id }) => id));
    const draft = {
      ...command,
      ...identity,
      variants: command.variants.map((variant) => ({
        ...variant,
        id: variant.id && knownIds.has(variant.id) ? variant.id : tokens.id(),
      })),
    };
    assertValidProduct(draft);
    await products.save(draft);
    return getById(identity.id);
  }

  return {
    getById,
    search: (filter: ProductFilter) => products.search(filter),
    async getPublished(slug: string): Promise<Product> {
      const product = await products.findBySlug(slug);
      if (!product?.active) throw notFound('Peça');
      return product;
    },
    create: (command: ProductCommand) =>
      persist({ id: tokens.id(), createdAt: clock().toISOString() }, command, []),
    async update(id: string, command: ProductCommand) {
      const current = await getById(id);
      return persist({ id, createdAt: current.createdAt }, command, current.variants);
    },
    async delete(id: string) {
      if (!(await products.delete(id))) throw notFound('Peça');
    },
  };
}

export type CatalogService = ReturnType<typeof makeCatalogService>;
