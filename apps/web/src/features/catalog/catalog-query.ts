import {
  AUDIENCES,
  PRODUCT_SORTS,
  type Audience,
  type ProductLine,
  type ProductSort,
} from '@sanmoove/contracts';

export interface CatalogFilters {
  search: string;
  audiences: Audience[];
  sizes: string[];
  colors: string[];
  minPriceCents: number | null;
  maxPriceCents: number | null;
  sort: ProductSort;
  page: number;
}

const list = (params: URLSearchParams, name: string) =>
  params.get(name)?.split(',').filter(Boolean) ?? [];
const positive = (value: string | null) => {
  const number = Number(value);
  return value && Number.isInteger(number) && number > 0 ? number : null;
};

/** Os filtros vivem no endereço: dá para voltar, favoritar e mandar o link para alguém. */
export function readFilters(params: URLSearchParams): CatalogFilters {
  const sort = PRODUCT_SORTS.find((option) => option === params.get('ordem'));
  return {
    search: params.get('busca') ?? '',
    audiences: AUDIENCES.filter((audience) => list(params, 'genero').includes(audience)),
    sizes: list(params, 'tamanho'),
    colors: list(params, 'cor'),
    minPriceCents: positive(params.get('min')),
    maxPriceCents: positive(params.get('max')),
    sort: sort ?? 'relevance',
    page: positive(params.get('pagina')) ?? 1,
  };
}

const compact = (entries: Record<string, string | number | boolean | null>) =>
  new URLSearchParams(
    Object.entries(entries).flatMap(([name, value]) => (value ? [[name, String(value)]] : [])),
  );

export const writeFilters = (filters: CatalogFilters) =>
  compact({
    busca: filters.search,
    genero: filters.audiences.join(','),
    tamanho: filters.sizes.join(','),
    cor: filters.colors.join(','),
    min: filters.minPriceCents,
    max: filters.maxPriceCents,
    ordem: filters.sort === 'relevance' ? null : filters.sort,
    pagina: filters.page > 1 ? filters.page : null,
  });

export interface CatalogScope {
  line?: ProductLine;
  onSale?: boolean;
}

export const toApiQuery = (filters: CatalogFilters, scope: CatalogScope) =>
  compact({
    search: filters.search,
    audience: filters.audiences.join(','),
    size: filters.sizes.join(','),
    color: filters.colors.join(','),
    minPriceCents: filters.minPriceCents,
    maxPriceCents: filters.maxPriceCents,
    sort: filters.sort,
    page: filters.page,
    line: scope.line ?? null,
    onSale: scope.onSale ?? null,
  }).toString();

export const toggle = <T>(values: T[], value: T) =>
  values.includes(value) ? values.filter((current) => current !== value) : [...values, value];
