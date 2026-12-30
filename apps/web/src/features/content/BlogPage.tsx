import { EmptyState } from '@sanmoove/ui-kit';
import { Link } from 'react-router';
import { formatDate } from '../../shared/lib/format.ts';
import { usePageTitle } from '../../shared/lib/use-page-title.ts';
import { QueryView } from '../../shared/ui/QueryView.tsx';
import styles from './content.module.css';
import { usePosts } from './content-api.ts';

export function BlogPage() {
  usePageTitle('Blog');
  return (
    <div className={styles.article}>
      <h1>Blog</h1>
      <QueryView query={usePosts()}>
        {(posts) =>
          posts.length === 0 ? (
            <EmptyState title="Os primeiros textos estão a caminho" />
          ) : (
            <ul className={styles.posts}>
              {posts.map((post) => (
                <li key={post.id}>
                  {post.coverUrl && <img src={post.coverUrl} alt="" loading="lazy" />}
                  <div>
                    <h2>
                      <Link to={`/blog/${post.slug}`}>{post.title}</Link>
                    </h2>
                    <p>{post.excerpt}</p>
                    {post.publishedAt && (
                      <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </div>
  );
}
