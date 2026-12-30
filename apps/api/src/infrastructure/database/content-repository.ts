import type { DatabaseSync } from 'node:sqlite';
import type {
  ContentRepository,
  SubscriberRepository,
} from '../../application/ports/repositories.ts';
import type { Page, Post, Subscriber } from '../../domain/content.ts';

const PAGE_COLUMNS = 'slug, title, body, updated_at AS updatedAt';
const POST_COLUMNS =
  'id, slug, title, excerpt, body, cover_url AS coverUrl, published, published_at AS publishedAt';

const toPost = (value: unknown): Post => {
  const row = value as Omit<Post, 'published'> & { published: number };
  return { ...row, published: row.published === 1 };
};

export function makeContentRepository(db: DatabaseSync): ContentRepository {
  const findPost = (column: 'id' | 'slug', value: string) => {
    const row = db.prepare(`SELECT ${POST_COLUMNS} FROM posts WHERE ${column} = ?`).get(value);
    return row ? toPost(row) : null;
  };
  return {
    async listPages() {
      return db
        .prepare(`SELECT ${PAGE_COLUMNS} FROM pages ORDER BY title`)
        .all() as unknown as Page[];
    },
    async findPage(slug) {
      const row = db.prepare(`SELECT ${PAGE_COLUMNS} FROM pages WHERE slug = ?`).get(slug);
      return (row as unknown as Page | undefined) ?? null;
    },
    async savePage({ slug, title, body, updatedAt }) {
      db.prepare(
        `INSERT INTO pages (slug, title, body, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (slug) DO UPDATE SET title = excluded.title, body = excluded.body, updated_at = excluded.updated_at`,
      ).run(slug, title, body, updatedAt);
    },
    async listPosts(onlyPublished) {
      return db
        .prepare(
          `SELECT ${POST_COLUMNS} FROM posts WHERE published >= ? ORDER BY published_at IS NOT NULL, published_at DESC`,
        )
        .all(Number(onlyPublished))
        .map(toPost);
    },
    async findPostById(id) {
      return findPost('id', id);
    },
    async findPostBySlug(slug) {
      return findPost('slug', slug);
    },
    async savePost(post) {
      db.prepare(
        `INSERT INTO posts (id, slug, title, excerpt, body, cover_url, published, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET slug = excluded.slug, title = excluded.title, excerpt = excluded.excerpt,
           body = excluded.body, cover_url = excluded.cover_url, published = excluded.published,
           published_at = excluded.published_at`,
      ).run(
        post.id,
        post.slug,
        post.title,
        post.excerpt,
        post.body,
        post.coverUrl,
        Number(post.published),
        post.publishedAt,
      );
    },
    async deletePost(id) {
      return db.prepare('DELETE FROM posts WHERE id = ?').run(id).changes > 0;
    },
  };
}

export function makeSubscriberRepository(db: DatabaseSync): SubscriberRepository {
  return {
    async add({ email, subscribedAt }) {
      db.prepare(
        'INSERT INTO subscribers (email, subscribed_at) VALUES (?, ?) ON CONFLICT DO NOTHING',
      ).run(email, subscribedAt);
    },
    async list() {
      return db
        .prepare(
          'SELECT email, subscribed_at AS subscribedAt FROM subscribers ORDER BY subscribed_at DESC',
        )
        .all() as unknown as Subscriber[];
    },
    async remove(email) {
      return db.prepare('DELETE FROM subscribers WHERE email = ?').run(email).changes > 0;
    },
  };
}
