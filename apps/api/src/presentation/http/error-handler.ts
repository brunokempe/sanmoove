import type { ApiErrorBody } from '@sanmoove/contracts';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { DomainError, type DomainErrorKind } from '../../domain/errors.ts';

type HandledError = FastifyError | ZodError | DomainError;

const DOMAIN_STATUS: Record<DomainErrorKind, number> = {
  invalid: 422,
  not_found: 404,
  conflict: 409,
  unauthorized: 401,
};

const respond = (
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
) => ({
  status,
  body: { error: { code, message, ...(fields && { fields }) } } satisfies ApiErrorBody,
});

function describeError(error: HandledError) {
  if (error instanceof DomainError)
    return respond(DOMAIN_STATUS[error.kind], error.code, error.message);
  if (error instanceof ZodError) {
    const fields = Object.fromEntries(
      error.issues.map(({ path, message }) => [path.join('.'), message]),
    );
    return respond(400, 'validation', 'Confira os campos destacados.', fields);
  }
  const status = error.statusCode ?? 500;
  if (status === 429) {
    return respond(
      429,
      'rate_limited',
      'Muitas tentativas seguidas. Aguarde um pouco e tente de novo.',
    );
  }
  if (status === 413) return respond(413, 'too_large', 'O arquivo passa do limite de 5 MB.');
  if (status < 500) return respond(status, 'bad_request', 'Não entendemos esse envio.');
  return respond(500, 'internal', 'Algo falhou do nosso lado. Tente de novo em instantes.');
}

export function handleError(error: HandledError, request: FastifyRequest, reply: FastifyReply) {
  const { status, body } = describeError(error);
  if (status >= 500) request.log.error({ err: error }, 'Erro inesperado');
  return reply.status(status).send(body);
}
