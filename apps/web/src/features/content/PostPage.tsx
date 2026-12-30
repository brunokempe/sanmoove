import { Link, useParams } from 'react-router';
import { formatDate } from '../../shared/lib/format.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { Markdown } from '../../shared/ui/Markdown.tsx';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import styles from './content.module.css';
import { usePost } from './content-api.ts';

export function PostPage() {
  const { slug = '' } = useParams();
  const query = usePost(slug);
  usePageTitle(query.data?.title);
  return (
    <QueryView query={query}>
      {(post) => (
        <article className={styles.article}>
          <Link to="/blog">Voltar ao blog</Link>
          <h1>{post.title}</h1>
          {post.publishedAt && (
            <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          )}
          {post.coverUrl && <img src={post.coverUrl} alt="" />}
          <Markdown>{post.body}</Markdown>
        </article>
      )}
    </QueryView>
  );
}
