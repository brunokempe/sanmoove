import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import fastifyStatic from '@fastify/static';
import { PAGE_SLUGS, PRODUCT_LINES } from '@sanmoove/contracts';
import type { FastifyInstance } from 'fastify';
import type { AppServices } from '../services.ts';
import { makeMetadataResolver } from './page-metadata.ts';
import { escapeHtml, renderHtml } from './render-html.ts';

const SITEMAP_PAGE_SIZE = 60;

export interface SeoRoutesOptions {
  services: AppServices;
  publicUrl: string;
  webDir: string;
}

export async function seoRoutes(
  app: FastifyInstance,
  { services, publicUrl, webDir }: SeoRoutesOptions,
) {
  const { catalog, content } = services;

  async function listProductPaths(page = 1): Promise<string[]> {
    const { items, total } = await catalog.search({
      sort: 'newest',
      page,
      pageSize: SITEMAP_PAGE_SIZE,
    });
    const paths = items.map(({ slug }) => `/produto/${slug}`);
    return page * SITEMAP_PAGE_SIZE < total
      ? [...paths, ...(await listProductPaths(page + 1))]
      : paths;
  }

  app.get('/robots.txt', (_request, reply) =>
    reply
      .type('text/plain')
      .send(
        `User-agent: *\nDisallow: /admin\nDisallow: /api\n\nSitemap: ${publicUrl}/sitemap.xml\n`,
      ),
  );

  app.get('/sitemap.xml', async (_request, reply) => {
    const posts = await content.listPublishedPosts();
    const paths = [
      '/',
      '/produtos',
      ...PRODUCT_LINES.map((line) => `/linha/${line}`),
      ...(await listProductPaths()),
      '/blog',
      ...posts.map(({ slug }) => `/blog/${slug}`),
      ...PAGE_SLUGS.map((slug) => `/institucional/${slug}`),
    ];
    const urls = paths
      .map((path) => `<url><loc>${escapeHtml(publicUrl + path)}</loc></url>`)
      .join('');
    return reply
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
      );
  });

  // Em desenvolvimento quem entrega as páginas é o Vite.
  const indexPath = join(webDir, 'index.html');
  if (!existsSync(indexPath)) return;
  const template = readFileSync(indexPath, 'utf8');
  const favicon = readFileSync(join(webDir, 'favicon.svg'));
  const resolveMetadata = makeMetadataResolver(services, publicUrl);

  await app.register(fastifyStatic, {
    root: join(webDir, 'assets'),
    prefix: '/assets/',
    decorateReply: false,
    immutable: true,
    maxAge: '1y',
  });
  app.get('/favicon.svg', (_request, reply) => reply.type('image/svg+xml').send(favicon));
  app.get('/*', async (request, reply) => {
    const { pathname } = new URL(request.url, publicUrl);
    const metadata = await resolveMetadata(pathname);
    const html = renderHtml(template, metadata, publicUrl + pathname, publicUrl);
    return reply
      .status(metadata.status)
      .type('text/html')
      .header('cache-control', 'no-cache')
      .send(html);
  });
}
