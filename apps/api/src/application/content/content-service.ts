import type { Page, Post } from '../../domain/content.ts';
import { DomainError, notFound } from '../../domain/errors.ts';
import type { Clock, TokenGenerator } from '../ports/gateways.ts';
import type { ContentRepository } from '../ports/repositories.ts';

export type PostCommand = Omit<Post, 'id' | 'publishedAt'>;

interface Dependencies {
  content: ContentRepository;
  tokens: TokenGenerator;
  clock: Clock;
}

export function makeContentService({ content, tokens, clock }: Dependencies) {
  async function persist(
    id: string,
    command: PostCommand,
    previousPublishedAt: string | null,
  ): Promise<Post> {
    const sameSlug = await content.findPostBySlug(command.slug);
    if (sameSlug && sameSlug.id !== id) {
      throw new DomainError('conflict', 'slug_exists', 'Já existe um texto com esse endereço.');
    }
    const publishedAt = previousPublishedAt ?? (command.published ? clock().toISOString() : null);
    const post = { ...command, id, publishedAt };
    await content.savePost(post);
    return post;
  }

  return {
    listPages: () => content.listPages(),
    async getPage(slug: string): Promise<Page> {
      const page = await content.findPage(slug);
      if (!page) throw notFound('Página');
      return page;
    },
    async updatePage(slug: string, changes: Pick<Page, 'title' | 'body'>): Promise<Page> {
      const page = { slug, ...changes, updatedAt: clock().toISOString() };
      await content.savePage(page);
      return page;
    },
    listPublishedPosts: () => content.listPosts(true),
    listAllPosts: () => content.listPosts(false),
    async getPublishedPost(slug: string): Promise<Post> {
      const post = await content.findPostBySlug(slug);
      if (!post?.published) throw notFound('Texto');
      return post;
    },
    createPost: (command: PostCommand) => persist(tokens.id(), command, null),
    async updatePost(id: string, command: PostCommand): Promise<Post> {
      const current = await content.findPostById(id);
      if (!current) throw notFound('Texto');
      return persist(id, command, current.publishedAt);
    },
    async deletePost(id: string) {
      if (!(await content.deletePost(id))) throw notFound('Texto');
    },
  };
}

export type ContentService = ReturnType<typeof makeContentService>;
