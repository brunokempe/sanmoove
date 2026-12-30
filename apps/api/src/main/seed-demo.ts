import type { ProductCommand } from '../application/catalog/catalog-service.ts';
import type { Audience, ProductLine } from '../domain/product.ts';
import { loadEnv } from '../infrastructure/config/env.ts';
import { makeContainer } from './container.ts';

/** Catálogo fictício para ver a loja funcionando. As peças reais são cadastradas no painel. */
const COLORS = {
  Preto: '#1E1E24',
  Marinho: '#2B2F5B',
  Pink: '#DE3167',
  Vinho: '#7C2440',
  Branco: '#F7F7F7',
  Rosa: '#F3B9C9',
  Azul: '#3D6BB5',
  Cinza: '#8B8D94',
} as const;
type Color = keyof typeof COLORS;

interface DemoProduct {
  name: string;
  description: string;
  lines: ProductLine[];
  audiences: Audience[];
  price: number;
  compareAt?: number;
  sizes: string[];
  colors: Color[];
  featured?: boolean;
}

const ADULT = ['P', 'M', 'G', 'GG'];
const PLUS = ['G1', 'G2', 'G3', 'G4'];

const PRODUCTS: DemoProduct[] = [
  {
    name: 'Legging Cintura Alta Impulso',
    description:
      'Legging de compressão média com cós alto e bolso lateral para o celular. Não fica transparente no agachamento.',
    lines: ['fitness'],
    audiences: ['feminino'],
    price: 15990,
    compareAt: 19990,
    sizes: ADULT,
    colors: ['Preto', 'Marinho', 'Vinho'],
    featured: true,
  },
  {
    name: 'Top Nadador Sustenta',
    description: 'Top de alta sustentação com costas nadador e bojo removível.',
    lines: ['fitness'],
    audiences: ['feminino'],
    price: 8990,
    sizes: ADULT,
    colors: ['Pink', 'Preto'],
    featured: true,
  },
  {
    name: 'Camiseta Dry Passo Leve',
    description: 'Camiseta de secagem rápida, leve e com costuras planas.',
    lines: ['fitness'],
    audiences: ['feminino', 'masculino'],
    price: 7990,
    sizes: ADULT,
    colors: ['Branco', 'Cinza', 'Azul'],
    featured: true,
  },
  {
    name: 'Shorts 2 em 1 Ritmo',
    description: 'Shorts com bermuda interna de compressão e bolso com zíper.',
    lines: ['fitness'],
    audiences: ['masculino'],
    price: 11990,
    compareAt: 13990,
    sizes: ADULT,
    colors: ['Preto', 'Marinho'],
  },
  {
    name: 'Collant Manga Longa Pliê',
    description: 'Collant em suplex com forro frontal e decote redondo.',
    lines: ['ballet'],
    audiences: ['feminino'],
    price: 10990,
    sizes: ['6', '8', '10', 'P', 'M', 'G'],
    colors: ['Preto', 'Rosa'],
    featured: true,
  },
  {
    name: 'Saia Transpassada Giro',
    description: 'Saia leve de amarrar, com caimento que acompanha o movimento.',
    lines: ['ballet'],
    audiences: ['feminino'],
    price: 6990,
    sizes: ['Único'],
    colors: ['Rosa', 'Preto', 'Branco'],
  },
  {
    name: 'Calça de Ballet Barra',
    description: 'Calça ajustada de malha firme para aulas e ensaios.',
    lines: ['ballet'],
    audiences: ['masculino'],
    price: 12990,
    sizes: ADULT,
    colors: ['Preto'],
  },
  {
    name: 'Maiô Natação Braçada',
    description: 'Maiô de treino com tecido resistente ao cloro e costas abertas.',
    lines: ['natacao'],
    audiences: ['feminino'],
    price: 16990,
    sizes: ADULT,
    colors: ['Marinho', 'Azul'],
    featured: true,
  },
  {
    name: 'Sunga Boxer Raia 4',
    description: 'Sunga boxer resistente ao cloro, com cordão interno.',
    lines: ['natacao', 'praia'],
    audiences: ['masculino'],
    price: 8490,
    sizes: ADULT,
    colors: ['Marinho', 'Preto'],
  },
  {
    name: 'Biquíni Cortininha Maré',
    description: 'Conjunto com top regulável e calcinha de laço. Proteção UV 50+.',
    lines: ['praia'],
    audiences: ['feminino'],
    price: 13990,
    compareAt: 17990,
    sizes: ADULT,
    colors: ['Pink', 'Azul'],
    featured: true,
  },
  {
    name: 'Legging Plus Conforto Total',
    description: 'Legging com modelagem plus, cós largo que não enrola e toque macio.',
    lines: ['plus', 'fitness'],
    audiences: ['feminino'],
    price: 17990,
    sizes: PLUS,
    colors: ['Preto', 'Vinho'],
    featured: true,
  },
  {
    name: 'Maiô Plus Onda',
    description: 'Maiô com sustentação reforçada, alças largas e forro completo.',
    lines: ['plus', 'praia'],
    audiences: ['feminino'],
    price: 21990,
    sizes: PLUS,
    colors: ['Marinho', 'Vinho'],
  },
];

const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function toCommand(demo: DemoProduct, index: number): ProductCommand {
  const combinations = demo.colors.flatMap((color) => demo.sizes.map((size) => ({ color, size })));
  return {
    slug: slugify(demo.name),
    name: demo.name,
    description: demo.description,
    lines: demo.lines,
    audiences: demo.audiences,
    priceCents: demo.price,
    compareAtPriceCents: demo.compareAt ?? null,
    images: [],
    weightGrams: 250,
    heightCm: 4,
    widthCm: 20,
    lengthCm: 28,
    active: true,
    featured: demo.featured ?? false,
    variants: combinations.map(({ color, size }, position) => ({
      sku: `DEMO-${index + 1}-${position + 1}`,
      size,
      color,
      colorHex: COLORS[color],
      stock: (position * 5 + index) % 9,
    })),
  };
}

const env = loadEnv();
if (env.NODE_ENV === 'production') {
  throw new Error('O catálogo de demonstração não pode ser criado em produção.');
}
const container = makeContainer(env, console);
const { access, catalog, content, coupons, settings } = container.services;

const { total } = await catalog.search({
  includeInactive: true,
  sort: 'newest',
  page: 1,
  pageSize: 1,
});
if (total > 0) {
  console.log('Já existem peças cadastradas; nada foi alterado.');
} else {
  for (const command of PRODUCTS.map(toCommand)) await catalog.create(command);
  await coupons.create({
    code: 'BEMVINDA10',
    kind: 'percent',
    value: 10,
    minSubtotalCents: 10000,
    usageLimit: null,
    expiresAt: null,
    active: true,
  });
  await content.createPost({
    slug: 'como-escolher-legging-para-treinar',
    title: 'Como escolher a legging certa para o seu treino',
    excerpt: 'Compressão, cós e tecido: o que olhar antes de comprar.',
    body: '## Comece pelo movimento\n\nPara corrida, prefira compressão média e cós alto. Para alongamento, um tecido mais macio dá liberdade.\n\n## Teste do agachamento\n\nAgache de frente para a luz: se o tecido clarear, procure uma gramatura maior.',
    coverUrl: null,
    published: true,
  });
  await settings.save({
    ...(await settings.get()),
    announcement: 'Frete grátis nas compras a partir de R$ 299',
    freeShippingMinCents: 29900,
    whatsapp: '5511900000000',
  });
  await access.register(process.env.DEMO_ADMIN_EMAIL ?? '', process.env.DEMO_ADMIN_PASSWORD ?? '');
  console.log(
    'Catálogo de demonstração criado. O acesso ao painel está em DEMO_ADMIN_* no arquivo .env.',
  );
}
container.close();
