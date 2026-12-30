import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { EMAIL_LOGO_CID, type Mailer } from '../../application/ports/gateways.ts';
import { LOGO_PATH } from './logo.ts';

/** Simulador: nada sai do computador. Cada e-mail vira um arquivo HTML para abrir no navegador. */
export function makeFakeMailer(directory: string): Mailer {
  return {
    async send({ subject, html }) {
      const logo = await readFile(LOGO_PATH, 'base64');
      await mkdir(directory, { recursive: true });
      const slug = subject
        .normalize('NFD')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .toLowerCase();
      await writeFile(
        join(directory, `${Date.now()}-${slug}.html`),
        html.replace(`cid:${EMAIL_LOGO_CID}`, `data:image/png;base64,${logo}`),
      );
    },
  };
}
