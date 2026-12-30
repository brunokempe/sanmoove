import { Button, Card, TextField } from '@sanmoove/ui-kit';
import styles from '../admin.module.css';
import { nextVariant, type VariantValues } from './product-form.ts';

interface VariantsEditorProps {
  variants: VariantValues[];
  errors: Record<string, string>;
  onChange: (variants: VariantValues[]) => void;
}

export function VariantsEditor({ variants, errors, onChange }: VariantsEditorProps) {
  const change = (key: string, changes: Partial<VariantValues>) =>
    onChange(
      variants.map((variant) => (variant.key === key ? { ...variant, ...changes } : variant)),
    );

  return (
    <Card className={styles.stack}>
      <h2>Tamanhos, cores e estoque</h2>
      {variants.map((variant, index) => {
        const errorOf = (field: string) => errors[`variants.${index}.${field}`];
        return (
          <div key={variant.key} className={styles.variant}>
            <TextField
              label="SKU"
              value={variant.sku}
              error={errorOf('sku')}
              onChange={(event) => change(variant.key, { sku: event.target.value })}
            />
            <TextField
              label="Tamanho"
              value={variant.size}
              error={errorOf('size')}
              onChange={(event) => change(variant.key, { size: event.target.value })}
            />
            <TextField
              label="Nome da cor"
              value={variant.color}
              error={errorOf('color')}
              onChange={(event) => change(variant.key, { color: event.target.value })}
            />
            <TextField
              label="Cor"
              type="color"
              value={variant.colorHex}
              onChange={(event) => change(variant.key, { colorHex: event.target.value })}
            />
            <TextField
              label="Estoque"
              type="number"
              min={0}
              value={variant.stock}
              error={errorOf('stock')}
              onChange={(event) => change(variant.key, { stock: Number(event.target.value) })}
            />
            <Button
              size="sm"
              variant="ghost"
              disabled={variants.length === 1}
              aria-label={`Remover variação ${index + 1}`}
              onClick={() => onChange(variants.filter(({ key }) => key !== variant.key))}
            >
              Remover
            </Button>
          </div>
        );
      })}
      <div>
        <Button
          variant="secondary"
          onClick={() => onChange([...variants, nextVariant(variants.at(-1))])}
        >
          Adicionar variação
        </Button>
      </div>
    </Card>
  );
}
