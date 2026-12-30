import { fileURLToPath } from 'node:url';

/** Desenho do cabeçalho do site em PNG, porque programas de e-mail não mostram SVG. */
export const LOGO_PATH = fileURLToPath(new URL('./assets/logo.png', import.meta.url));
