import { AUDIENCE_LABELS, type Audience, type ProductListDto } from '@sanmoove/contracts';
import { Checkbox } from '@sanmoove/ui-kit';
import { toggle, type CatalogFilters } from './catalog-query.ts';
import styles from './catalog.module.css';
import { compareSizes } from './size-order.ts';

const PRICE_RANGES = [
  { label: 'Até R$ 80', min: null, max: 8000 },
  { label: 'R$ 80 a R$ 150', min: 8000, max: 15000 },
  { label: 'Acima de R$ 150', min: 15000, max: null },
];

interface FilterPanelProps {
  facets: ProductListDto['facets'];
  filters: CatalogFilters;
  onChange: (changes: Partial<CatalogFilters>) => void;
}

export function FilterPanel({ facets, filters, onChange }: FilterPanelProps) {
  const isRange = ({ min, max }: (typeof PRICE_RANGES)[number]) =>
    filters.minPriceCents === min && filters.maxPriceCents === max;

  return (
    <div className={styles.filters}>
      <fieldset>
        <legend>Gênero</legend>
        {facets.audiences.map(({ value, count }) => (
          <Checkbox
            key={value}
            label={<FilterLabel name={AUDIENCE_LABELS[value as Audience]} count={count} />}
            checked={filters.audiences.includes(value as Audience)}
            onChange={() => onChange({ audiences: toggle(filters.audiences, value as Audience) })}
          />
        ))}
      </fieldset>
      <fieldset>
        <legend>Tamanho</legend>
        <div className={styles.sizes}>
          {facets.sizes
            .toSorted((a, b) => compareSizes(a.value, b.value))
            .map(({ value }) => (
              <button
                key={value}
                type="button"
                aria-pressed={filters.sizes.includes(value)}
                onClick={() => onChange({ sizes: toggle(filters.sizes, value) })}
              >
                {value}
              </button>
            ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Cor</legend>
        {facets.colors.map(({ value, hex, count }) => (
          <Checkbox
            key={value}
            label={<FilterLabel name={value} count={count} swatch={hex} />}
            checked={filters.colors.includes(value)}
            onChange={() => onChange({ colors: toggle(filters.colors, value) })}
          />
        ))}
      </fieldset>
      <fieldset>
        <legend>Preço</legend>
        {PRICE_RANGES.map((range) => (
          <Checkbox
            key={range.label}
            label={range.label}
            checked={isRange(range)}
            onChange={() =>
              onChange(
                isRange(range)
                  ? { minPriceCents: null, maxPriceCents: null }
                  : { minPriceCents: range.min, maxPriceCents: range.max },
              )
            }
          />
        ))}
      </fieldset>
    </div>
  );
}

const FilterLabel = ({ name, count, swatch }: { name: string; count: number; swatch?: string }) => (
  <span className={styles.filterLabel}>
    {swatch && <span className={styles.swatch} style={{ background: swatch }} />}
    {name} <span className={styles.filterCount}>({count})</span>
  </span>
);
