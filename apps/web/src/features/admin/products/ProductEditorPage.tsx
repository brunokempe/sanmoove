import {
  AUDIENCE_LABELS,
  AUDIENCES,
  LINE_LABELS,
  PRODUCT_LINES,
  productInput,
  type ProductDto,
} from '@sanmoove/contracts';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  MoneyField,
  TextAreaField,
  TextField,
} from '@sanmoove/ui-kit';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { slugify } from '../../../shared/lib/format.ts';
import { useForm } from '../../../shared/lib/use-form.ts';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import { toggle } from '../../catalog/catalog-query.ts';
import styles from '../admin.module.css';
import { useAdminProduct, useDeleteProduct, useSaveProduct } from '../admin-api.ts';
import { ConfirmButton } from '../../../shared/ui/ConfirmButton.tsx';
import { ImagesEditor } from './ImagesEditor.tsx';
import { emptyProduct, toValues } from './product-form.ts';
import { VariantsEditor } from './VariantsEditor.tsx';

export function ProductEditorPage() {
  const { id } = useParams();
  return id ? <ExistingProduct key={id} id={id} /> : <ProductForm />;
}

function ExistingProduct({ id }: { id: string }) {
  return (
    <QueryView query={useAdminProduct(id)}>
      {(product) => <ProductForm product={product} />}
    </QueryView>
  );
}

const PACKAGE_FIELDS = [
  ['weightGrams', 'Peso (g)'],
  ['heightCm', 'Altura (cm)'],
  ['widthCm', 'Largura (cm)'],
  ['lengthCm', 'Comprimento (cm)'],
] as const;

function ProductForm({ product }: { product?: ProductDto }) {
  const navigate = useNavigate();
  const save = useSaveProduct();
  const remove = useDeleteProduct();
  const { values, set, errors, message, validate, showError } = useForm(
    productInput,
    product ? toValues(product) : emptyProduct(),
  );
  const backToList = () => navigate('/admin/pecas');

  function rename(name: string) {
    // Peça publicada mantém o endereço, para não quebrar links já compartilhados.
    const followsName = !product && values.slug === slugify(values.name);
    set({ name, ...(followsName && { slug: slugify(name) }) });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const data = validate();
    if (data) save.mutate({ id: product?.id, data }, { onSuccess: backToList, onError: showError });
  }

  return (
    <form className={styles.stack} onSubmit={submit} noValidate>
      <Link to="/admin/pecas">Voltar às peças</Link>
      <header className={styles.header}>
        <h1>{product ? product.name : 'Cadastrar peça'}</h1>
        {product && (
          <ConfirmButton
            label="Excluir peça"
            question="Excluir esta peça?"
            explanation="Ela sai da loja e do painel, e não dá para desfazer. Para só esconder, desmarque “À venda”."
            mutation={remove}
            input={product.id}
            onDone={backToList}
          />
        )}
      </header>

      <Card className={styles.fields}>
        <TextField
          label="Nome"
          value={values.name}
          error={errors.name}
          onChange={(event) => rename(event.target.value)}
        />
        <TextField
          label="Endereço na loja"
          hint={`/produto/${values.slug || 'nome-da-peca'}`}
          value={values.slug}
          error={errors.slug}
          onChange={(event) => set({ slug: event.target.value })}
        />
        <TextAreaField
          className={styles.full}
          label="Descrição"
          value={values.description}
          error={errors.description}
          onChange={(event) => set({ description: event.target.value })}
        />
        <MoneyField
          label="Preço"
          valueCents={values.priceCents}
          error={errors.priceCents}
          onValueChange={(priceCents) => set({ priceCents })}
        />
        <MoneyField
          label="Preço anterior (opcional)"
          hint="Aparece riscado e coloca a peça em Ofertas."
          valueCents={values.compareAtPriceCents ?? 0}
          error={errors.compareAtPriceCents}
          onValueChange={(cents) => set({ compareAtPriceCents: cents || null })}
        />
        <fieldset>
          <legend className={styles.legend}>Linhas</legend>
          <div className={styles.checks}>
            {PRODUCT_LINES.map((line) => (
              <Checkbox
                key={line}
                label={LINE_LABELS[line]}
                checked={values.lines.includes(line)}
                onChange={() => set({ lines: toggle(values.lines, line) })}
              />
            ))}
          </div>
          {errors.lines && <p className={styles.error}>{errors.lines}</p>}
        </fieldset>
        <fieldset>
          <legend className={styles.legend}>Público</legend>
          <div className={styles.checks}>
            {AUDIENCES.map((audience) => (
              <Checkbox
                key={audience}
                label={AUDIENCE_LABELS[audience]}
                checked={values.audiences.includes(audience)}
                onChange={() => set({ audiences: toggle(values.audiences, audience) })}
              />
            ))}
          </div>
          {errors.audiences && <p className={styles.error}>{errors.audiences}</p>}
        </fieldset>
        <div className={`${styles.full} ${styles.checks}`}>
          <Checkbox
            label="À venda"
            checked={values.active}
            onChange={(event) => set({ active: event.target.checked })}
          />
          <Checkbox
            label="Destaque na página inicial"
            checked={values.featured}
            onChange={(event) => set({ featured: event.target.checked })}
          />
        </div>
      </Card>

      <ImagesEditor
        images={values.images}
        onChange={(update) => set({ images: update(values.images) })}
      />
      <VariantsEditor
        variants={values.variants}
        errors={errors}
        onChange={(variants) => set({ variants })}
      />

      <Card className={styles.stack}>
        <h2>Embalagem para o frete</h2>
        <p className={styles.note}>Medidas da peça já embalada. O frete é calculado com elas.</p>
        <div className={styles.fields}>
          {PACKAGE_FIELDS.map(([field, label]) => (
            <TextField
              key={field}
              className={styles.quarter}
              type="number"
              min={1}
              label={label}
              value={values[field] || ''}
              error={errors[field]}
              onChange={(event) => set({ [field]: Number(event.target.value) })}
            />
          ))}
        </div>
      </Card>

      {message && <Alert tone="danger">{message}</Alert>}
      <div className={styles.actions}>
        <Button type="submit" loading={save.isPending}>
          Salvar peça
        </Button>
      </div>
    </form>
  );
}
