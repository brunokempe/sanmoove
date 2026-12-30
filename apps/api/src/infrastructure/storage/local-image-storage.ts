import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ImageStorage } from '../../application/ports/gateways.ts';
import { DomainError } from '../../domain/errors.ts';

/** O formato é decidido pelos primeiros bytes do arquivo, não pelo nome enviado. */
function detectExtension(content: Buffer): string | null {
  if (content.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg';
  if (content.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png';
  const isRiff = content.subarray(0, 4).toString('latin1') === 'RIFF';
  if (isRiff && content.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
}

export function makeLocalImageStorage(directory: string): ImageStorage {
  return {
    async save(content) {
      const extension = detectExtension(content);
      if (!extension) {
        throw new DomainError('invalid', 'unsupported_image', 'Envie uma imagem JPG, PNG ou WebP.');
      }
      const name = `${randomUUID()}.${extension}`;
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, name), content);
      return `/uploads/${name}`;
    },
  };
}
