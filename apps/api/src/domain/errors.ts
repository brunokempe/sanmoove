export type DomainErrorKind = 'invalid' | 'not_found' | 'conflict' | 'unauthorized';

/** Falha esperada do negócio. A mensagem é escrita para quem está usando a loja. */
export class DomainError extends Error {
  readonly kind: DomainErrorKind;
  readonly code: string;

  constructor(kind: DomainErrorKind, code: string, message: string) {
    super(message);
    this.name = 'DomainError';
    this.kind = kind;
    this.code = code;
  }
}

export const notFound = (what: string) =>
  new DomainError('not_found', 'not_found', `${what}: não encontramos esse registro.`);
