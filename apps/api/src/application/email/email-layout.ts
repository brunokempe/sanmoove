import type { StoreSettings } from '../../domain/store-settings.ts';
import { EMAIL_LOGO_CID, type EmailMessage } from '../ports/gateways.ts';

const STORE_NAME = 'SanMoove';
const SLOGAN = 'Movimente-se';
/** As mesmas cores do tema claro da loja (`lightTheme`, no UI Kit). */
const COLOR = {
  canvas: '#F4F5FA',
  surface: '#FFFFFF',
  line: '#DDE0EC',
  text: '#24254A',
  muted: '#5C5E70',
  navy: '#383966',
  primary: '#3D4A98',
  magenta: '#DE3167',
};
/** Metropolis é a fonte do site; quem não a tem vê a mais parecida disponível. */
const FONT = "Metropolis,Montserrat,'Segoe UI',Arial,Helvetica,sans-serif";

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? '',
  );

/** Só letras: qualquer pessoa digita o nome, e um endereço ali viraria link no e-mail da loja. */
function greeting(name: string) {
  const [first = ''] = name.trim().split(/\s+/);
  return /^[\p{L}'’-]+$/u.test(first) ? `Olá, ${first}!` : 'Olá!';
}

/** Descrição à esquerda e valor à direita. */
export type Row = [string, string];

export interface EmailContent {
  to: string;
  customerName: string;
  subject: string;
  title: string;
  paragraphs: string[];
  action: { label: string; url: string };
  /** Tabela abaixo do botão, com uma linha separando cada grupo. */
  summary?: { title: string; groups: Row[][] };
}

export const storeUrl = (publicUrl: string, path: string) =>
  `${publicUrl.replace(/\/$/, '')}${path}`;

/** Monta o texto e o HTML com a identidade da loja, iguais para todos os avisos. */
export function renderEmail(content: EmailContent, settings: StoreSettings): EmailMessage {
  const { to, subject, title, paragraphs, action, summary } = content;
  const hello = greeting(content.customerName);
  const contacts: { label: string; url: string }[] = [
    ...(settings.whatsapp
      ? [{ label: 'WhatsApp', url: `https://wa.me/${settings.whatsapp.replace(/\D/g, '')}` }]
      : []),
    ...(settings.contactEmail
      ? [{ label: settings.contactEmail, url: `mailto:${settings.contactEmail}` }]
      : []),
  ];

  const text = [
    hello,
    title,
    ...paragraphs,
    ...(summary
      ? [
          `${summary.title}\n${summary.groups
            .flat()
            .map(([label, value]) => `${label}: ${value}`)
            .join('\n')}`,
        ]
      : []),
    `${action.label}: ${action.url}`,
    ...contacts.map(({ label, url }) => `Dúvidas? ${label}: ${url}`),
    STORE_NAME,
  ].join('\n\n');

  const row = ([label, value]: Row) =>
    `<tr><td style="padding:6px 0">${escapeHtml(label)}</td><td align="right" style="padding:6px 0 6px 12px;white-space:nowrap">${escapeHtml(value)}</td></tr>`;
  const paragraph = (content: string) =>
    `<p style="margin:0 0 12px;line-height:1.5">${escapeHtml(content)}</p>`;
  const contactLink = ({ label, url }: { label: string; url: string }) =>
    `<a href="${escapeHtml(url)}" style="color:${COLOR.primary}">${escapeHtml(label)}</a>`;
  const instagram = settings.instagram
    ? `<td align="right"><a href="https://www.instagram.com/${escapeHtml(encodeURIComponent(settings.instagram))}/" style="color:#FFFFFF;text-decoration:none">@${escapeHtml(settings.instagram)}</a></td>`
    : '';
  const table = (rows: Row[]) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:${COLOR.text};border-top:1px solid ${COLOR.line}">${rows.map(row).join('')}</table>`;
  const details = summary
    ? `<h2 style="margin:0 0 8px;font-size:16px;color:${COLOR.text}">${escapeHtml(summary.title)}</h2>\n${summary.groups.map(table).join('\n')}`
    : '';
  // Programas de e-mail só entendem tabelas e estilos escritos em cada elemento.
  const html = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;background:${COLOR.canvas};font-family:${FONT};font-size:16px;color:${COLOR.text}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${COLOR.canvas}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${FONT};color:${COLOR.text}">
<tr><td bgcolor="${COLOR.surface}" style="background:${COLOR.surface};padding:28px 28px 24px;border-radius:28px 6px 0 0;border-bottom:3px solid ${COLOR.magenta}"><img src="cid:${EMAIL_LOGO_CID}" width="220" height="22" alt="${STORE_NAME}" style="display:block;border:0;font-size:22px;font-weight:bold;color:${COLOR.navy}"></td></tr>
<tr><td bgcolor="${COLOR.surface}" style="background:${COLOR.surface};padding:28px">
<p style="margin:0 0 8px">${escapeHtml(hello)}</p>
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;color:${COLOR.text}">${escapeHtml(title)}</h1>
${paragraphs.map(paragraph).join('\n')}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td bgcolor="${COLOR.primary}" style="background:${COLOR.primary};border-radius:6px"><a href="${escapeHtml(action.url)}" style="display:inline-block;color:#FFFFFF;text-decoration:none;padding:13px 22px;font-weight:bold">${escapeHtml(action.label)}</a></td></tr></table>
${details}
${contacts.length > 0 ? `<p style="margin:24px 0 0;font-size:13px;color:${COLOR.muted}">Dúvidas? Fale com a gente: ${contacts.map(contactLink).join(' ou ')}</p>` : ''}
</td></tr>
<tr><td bgcolor="${COLOR.navy}" style="background:${COLOR.navy};color:#FFFFFF;padding:18px 28px;border-radius:0 0 28px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="color:#FFFFFF;font-size:14px"><tr><td style="font-size:18px;font-weight:bold;font-style:italic">${SLOGAN}</td>${instagram}</tr></table></td></tr>
</table>
</td></tr></table>
</body>
</html>
`;
  return { to, subject, html, text, replyTo: settings.contactEmail || null };
}
