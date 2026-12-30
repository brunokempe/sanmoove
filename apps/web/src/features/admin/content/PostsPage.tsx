import { postInput, type PostDto, type PostInput } from '@sanmoove/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Table,
  TextAreaField,
  TextField,
} from '@sanmoove/ui-kit';
import { useState, type FormEvent } from 'react';
import { slugify } from '../../../shared/lib/format.ts';
import { useForm } from '../../../shared/lib/use-form.ts';
import { QueryView } from '../../../shared/ui/QueryView.tsx';
import styles from '../admin.module.css';
import { useAdminPosts, useDeletePost, useSavePost } from '../admin-api.ts';
import { ConfirmButton } from '../../../shared/ui/ConfirmButton.tsx';
import { ImageInput } from '../ImageInput.tsx';
import { MARKDOWN_HINT } from './markdown-hint.ts';

const NEW_POST: PostInput = {
  slug: '',
  title: '',
  excerpt: '',
  body: '',
  coverUrl: null,
  published: false,
};

export function PostsPage() {
  const query = useAdminPosts();
  const [editing, setEditing] = useState<PostDto | 'new' | null>(null);
  if (editing)
    return (
      <PostForm {...(editing !== 'new' && { post: editing })} onDone={() => setEditing(null)} />
    );
  return (
    <div className={styles.stack}>
      <header className={styles.header}>
        <h1>Blog</h1>
        <Button onClick={() => setEditing('new')}>Escrever texto</Button>
      </header>
      <QueryView query={query}>
        {(posts) =>
          posts.length === 0 ? (
            <EmptyState
              title="Nenhum texto ainda"
              description="Textos sobre treino e dança ajudam a loja a aparecer nas buscas."
            />
          ) : (
            <Table
              caption="Textos do blog"
              rows={posts}
              rowKey={({ id }) => id}
              columns={[
                { header: 'Título', cell: ({ title }) => title },
                {
                  header: 'Situação',
                  cell: ({ published }) =>
                    published ? <Badge tone="success">Publicado</Badge> : <Badge>Rascunho</Badge>,
                },
                {
                  header: '',
                  align: 'end',
                  cell: (post) => (
                    <Button size="sm" variant="secondary" onClick={() => setEditing(post)}>
                      Editar
                    </Button>
                  ),
                },
              ]}
            />
          )
        }
      </QueryView>
    </div>
  );
}

function PostForm({ post, onDone }: { post?: PostDto; onDone: () => void }) {
  const save = useSavePost();
  const remove = useDeletePost();
  const { values, set, errors, message, validate, showError } = useForm(
    postInput,
    post ?? NEW_POST,
  );

  function retitle(title: string) {
    const followsTitle = !post && values.slug === slugify(values.title);
    set({ title, ...(followsTitle && { slug: slugify(title) }) });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const data = validate();
    if (data) save.mutate({ id: post?.id, data }, { onSuccess: onDone, onError: showError });
  }

  return (
    <form className={styles.stack} onSubmit={submit} noValidate>
      <header className={styles.header}>
        <h1>{post ? 'Editar texto' : 'Escrever texto'}</h1>
        <Button variant="secondary" onClick={onDone}>
          Voltar
        </Button>
        {post && (
          <ConfirmButton
            label="Excluir"
            question="Excluir este texto?"
            explanation="Ele sai do blog e não dá para desfazer."
            mutation={remove}
            input={post.id}
            onDone={onDone}
          />
        )}
      </header>
      <Card className={styles.fields}>
        <TextField
          label="Título"
          value={values.title}
          error={errors.title}
          onChange={(event) => retitle(event.target.value)}
        />
        <TextField
          label="Endereço"
          hint={`/blog/${values.slug}`}
          value={values.slug}
          error={errors.slug}
          onChange={(event) => set({ slug: event.target.value })}
        />
        <TextField
          className={styles.full}
          label="Resumo"
          hint="Aparece no Google e na lista do blog."
          maxLength={180}
          value={values.excerpt}
          error={errors.excerpt}
          onChange={(event) => set({ excerpt: event.target.value })}
        />
        <TextAreaField
          className={styles.full}
          label="Texto"
          hint={MARKDOWN_HINT}
          rows={16}
          value={values.body}
          error={errors.body}
          onChange={(event) => set({ body: event.target.value })}
        />
        <div className={`${styles.full} ${styles.stack}`}>
          {values.coverUrl && (
            <div className={styles.imageItem}>
              <img src={values.coverUrl} alt="Capa" />
              <Button size="sm" variant="ghost" onClick={() => set({ coverUrl: null })}>
                Remover
              </Button>
            </div>
          )}
          <ImageInput label="Enviar foto de capa" onUploaded={(coverUrl) => set({ coverUrl })} />
        </div>
        <Checkbox
          className={styles.full}
          label="Publicado"
          checked={values.published}
          onChange={(event) => set({ published: event.target.checked })}
        />
      </Card>
      {message && <Alert tone="danger">{message}</Alert>}
      <div>
        <Button type="submit" loading={save.isPending}>
          Salvar texto
        </Button>
      </div>
    </form>
  );
}
