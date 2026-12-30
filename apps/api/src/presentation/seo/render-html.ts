import type { PageMetadata } from './page-metadata.ts';

const SEO_BLOCK = /<!--seo-->[\s\S]*<!--\/seo-->/;
const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (character) => ENTITIES[character] ?? character);

/** Troca o bloco `<!--seo-->` do index.html pelas informações da página pedida. */
export function renderHtml(
  template: string,
  metadata: PageMetadata,
  url: string,
  publicUrl: string,
): string {
  const title = escapeHtml(metadata.title);
  const description = escapeHtml(metadata.description);
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    metadata.indexable
      ? `<link rel="canonical" href="${escapeHtml(url)}">`
      : '<meta name="robots" content="noindex">',
    '<meta property="og:type" content="website">',
    '<meta property="og:locale" content="pt_BR">',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${escapeHtml(url)}">`,
    metadata.image &&
      `<meta property="og:image" content="${escapeHtml(publicUrl + metadata.image)}">`,
    metadata.structuredData &&
      `<script type="application/ld+json">${JSON.stringify(metadata.structuredData).replace(/</g, '\\u003c')}</script>`,
  ];
  const block = tags.filter(Boolean).join('\n    ');
  return template.replace(SEO_BLOCK, () => block);
}
