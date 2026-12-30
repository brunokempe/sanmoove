import { pageInput, type PageDto } from '@sanmoove/contracts';
import { Alert, Button, Card, SelectField, TextAreaField, TextField } from '@sanmoove/ui-kit';
import { useState, type FormEvent } from 'react';
import { useForm } from '../../../shared/lib/use-form.ts';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import styles from '../admin.module.css';
import { useAdminPages, useSavePage } from '../admin-api.ts';
import { MARKDOWN_HINT } from './markdown-hint.ts';

export function PagesPage() {
  const [slug, setSlug] = useState('sobre');
  return (
    <QueryView query={useAdminPages()}>
      {(pages) => {
        const page = pages.find((option) => option.slug === slug) ?? pages[0];
        return (
          <div className={styles.stack}>
            <h1>Páginas</h1>
            <SelectField
              label="Página"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
            >
              {pages.map((option) => (
                <option key={option.slug} value={option.slug}>
                  {option.title}
                </option>
              ))}
            </SelectField>
            {page && <PageForm key={page.slug} page={page} />}
          </div>
        );
      }}
    </QueryView>
  );
}

function PageForm({ page }: { page: PageDto }) {
  const save = useSavePage(page.slug);
  const { values, set, errors, message, validate, showError } = useForm(pageInput, {
    title: page.title,
    body: page.body,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const data = validate();
    if (data) save.mutate(data, { onError: showError });
  }

  return (
    <form onSubmit={submit} noValidate>
      <Card className={styles.stack}>
        <TextField
          label="Título"
          value={values.title}
          error={errors.title}
          onChange={(event) => set({ title: event.target.value })}
        />
        <TextAreaField
          label="Texto"
          hint={MARKDOWN_HINT}
          rows={18}
          value={values.body}
          error={errors.body}
          onChange={(event) => set({ body: event.target.value })}
        />
        {message && <Alert tone="danger">{message}</Alert>}
        {save.isSuccess && <Alert tone="success">Página salva.</Alert>}
        <div>
          <Button type="submit" loading={save.isPending}>
            Salvar página
          </Button>
        </div>
      </Card>
    </form>
  );
}
