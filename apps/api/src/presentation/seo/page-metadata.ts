import { LINE_LABELS, PRODUCT_LINES, type ProductLine } from '@sanmoove/contracts';
import { DomainError } from '../../domain/errors.ts';
import type { Product } from '../../domain/product.ts';
import type { AppServices } from '../services.ts';

export interface PageMetadata {
  status: 200 | 404;
  title: string;
  description: string;
  image?: string | undefined;
  indexable: boolean;
  structuredData?: object;
}

const SITE_NAME = 'SanMoove | Moda e Movimento';
const DESCRIPTION =
  'Moda fitness, ballet, natação, praia e plus, para todos os movimentos. Compre online na SanMoove.';

const page = (title: string, description = DESCRIPTION): PageMetadata => ({
  status: 200,
  title: `${title} | SanMoove`,
  description,
  indexable: true,
});
const privatePage = (): PageMetadata => ({ ...page('Loja'), indexable: false });
const missingPage = (): PageMetadata => ({
  ...page('Página não encontrada'),
  status: 404,
  indexable: false,
});

const summarize = (markdown: string) =>
  markdown
    .replace(/[#*_>[\]()]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 155);

function productStructuredData(product: Product, url: string, publicUrl: string) {
  const inStock = product.variants.some(({ stock }) => stock > 0);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images.map((image) => `${publicUrl}${image.url}`),
    brand: { '@type': 'Brand', name: 'SanMoove' },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'BRL',
      price: (product.priceCents / 100).toFixed(2),
      availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
    },
  };
}

type Resolver = (slug: string, url: string) => Promise<PageMetadata> | PageMetadata;

/** Título, descrição e dados estruturados de cada endereço, para buscadores e prévias de link. */
export function makeMetadataResolver({ catalog, content }: AppServices, publicUrl: string) {
  const resolvers = new Map<string, Resolver>([
    ['', () => ({ ...page(''), title: SITE_NAME })],
    ['produtos', () => page('Todas as peças')],
    ['ofertas', () => page('Ofertas')],
    [
      'linha',
      (slug) => {
        const isLine = (PRODUCT_LINES as readonly string[]).includes(slug);
        return isLine ? page(LINE_LABELS[slug as ProductLine]) : missingPage();
      },
    ],
    [
      'produto',
      async (slug, url) => {
        const product = await catalog.getPublished(slug);
        return {
          ...page(product.name, summarize(product.description) || DESCRIPTION),
          image: product.images[0]?.url,
          structuredData: productStructuredData(product, url, publicUrl),
        };
      },
    ],
    [
      'blog',
      async (slug) => {
        if (!slug) return page('Blog', 'Dicas de treino, dança, natação e moda da SanMoove.');
        const post = await content.getPublishedPost(slug);
        return { ...page(post.title, post.excerpt), image: post.coverUrl ?? undefined };
      },
    ],
    [
      'institucional',
      async (slug) => {
        const { title, body } = await content.getPage(slug);
        return page(title, summarize(body) || DESCRIPTION);
      },
    ],
    ...['carrinho', 'finalizar', 'pedido', 'entrar', 'cadastrar', 'conta', 'admin'].map(
      (section): [string, Resolver] => [section, privatePage],
    ),
  ]);

  return async function resolveMetadata(path: string): Promise<PageMetadata> {
    const [section = '', slug = ''] = path.split('/').filter(Boolean);
    try {
      return (await resolvers.get(section)?.(slug, `${publicUrl}${path}`)) ?? missingPage();
    } catch (error) {
      if (error instanceof DomainError && error.kind === 'not_found') return missingPage();
      throw error;
    }
  };
}
