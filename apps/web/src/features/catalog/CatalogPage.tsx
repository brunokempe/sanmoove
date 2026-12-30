import { LINE_LABELS, PRODUCT_LINES, type ProductSort } from '@sanmoove/contracts';
import { Button, Dialog, EmptyState, Pagination, SelectField } from '@sanmoove/ui-kit';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { pluralize } from '../../shared/lib/format.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { NotFound, QueryView } from '../../shared/ui/QueryView.tsx';
import { useProducts } from './catalog-api.ts';
import { readFilters, toApiQuery, writeFilters, type CatalogFilters } from './catalog-query.ts';
import styles from './catalog.module.css';
import { FilterPanel } from './FilterPanel.tsx';
import { ProductCard } from './ProductCard.tsx';

const SORT_LABELS: Record<ProductSort, string> = {
  relevance: 'Mais relevantes',
  newest: 'Novidades',
  'price-asc': 'Menor preço',
  'price-desc': 'Maior preço',
};

export function CatalogPage({ onSale = false }: { onSale?: boolean }) {
  const { line: lineParam } = useParams();
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filters = readFilters(params);
  const line = PRODUCT_LINES.find((option) => option === lineParam);
  const query = useProducts(toApiQuery(filters, { ...(line && { line }), onSale }));

  const heading = line ? LINE_LABELS[line] : onSale ? 'Ofertas' : 'Todas as peças';
  const title = filters.search ? `Resultados para “${filters.search}”` : heading;
  usePageTitle(title);
  if (lineParam && !line) return <NotFound />;

  const update = (changes: Partial<CatalogFilters>) =>
    setParams(writeFilters({ ...filters, page: 1, ...changes }), {
      preventScrollReset: !changes.page,
    });
  const clear = () =>
    setParams(filters.search ? { busca: filters.search } : {}, { preventScrollReset: true });

  return (
    <QueryView query={query}>
      {({ items, total, pageSize, facets }) => (
        <div className={styles.catalog}>
          <aside className={styles.sidebar} aria-label="Filtros">
            <FilterPanel facets={facets} filters={filters} onChange={update} />
          </aside>
          <div>
            <header className={styles.toolbar}>
              <div>
                <h1>{title}</h1>
                <p aria-live="polite">{pluralize(total, 'peça', 'peças')}</p>
              </div>
              <Button
                variant="secondary"
                className={styles.filterButton}
                onClick={() => setFiltersOpen(true)}
              >
                Filtrar
              </Button>
              <SelectField
                label="Ordenar por"
                value={filters.sort}
                onChange={(event) => update({ sort: event.target.value as ProductSort })}
              >
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
            </header>
            {items.length === 0 ? (
              <EmptyState
                title="Nenhuma peça com esses filtros"
                description="Tente outro tamanho, outra cor ou uma palavra mais curta."
                action={<Button onClick={clear}>Limpar filtros</Button>}
              />
            ) : (
              <div className={styles.grid}>
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
            <Pagination
              page={filters.page}
              pageCount={Math.ceil(total / pageSize)}
              onChange={(page) => update({ page })}
            />
          </div>
          <Dialog
            open={filtersOpen}
            title="Filtrar"
            placement="right"
            onClose={() => setFiltersOpen(false)}
          >
            <FilterPanel facets={facets} filters={filters} onChange={update} />
            <Button fullWidth className={styles.applyFilters} onClick={() => setFiltersOpen(false)}>
              Ver {pluralize(total, 'peça', 'peças')}
            </Button>
          </Dialog>
        </div>
      )}
    </QueryView>
  );
}
