import { useParams } from 'react-router';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { Markdown } from '../../shared/ui/Markdown.tsx';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import styles from './content.module.css';
import { usePage } from './content-api.ts';

export function InstitutionalPage() {
  const { slug = '' } = useParams();
  const query = usePage(slug);
  usePageTitle(query.data?.title);
  return (
    <QueryView query={query}>
      {({ title, body }) => (
        <article className={styles.article}>
          <h1>{title}</h1>
          <Markdown>{body}</Markdown>
        </article>
      )}
    </QueryView>
  );
}
