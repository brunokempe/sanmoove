import { useState } from 'react';
import type { z } from 'zod';
import { ApiError } from '../api/http.ts';

/** Aceita uma função quando a mudança depende do valor mais recente, como depois de uma consulta. */
export type FormSetter<Values> = (
  changes: Partial<Values> | ((current: Values) => Partial<Values>),
) => void;

type Errors = Record<string, string>;
interface Failure {
  message: string;
  fields: Errors;
}

const collectErrors = (error: z.ZodError): Errors =>
  Object.fromEntries(error.issues.map(({ path, message }) => [path.join('.'), message]).reverse());

/** Estado de formulário validado pelo mesmo contrato que a API usa. */
export function useForm<Schema extends z.ZodType, Values extends object>(
  schema: Schema,
  initial: Values,
) {
  const [values, setValues] = useState(initial);
  const [wasSubmitted, setWasSubmitted] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  // Nada é cobrado antes do primeiro envio; depois dele, cada erro some assim que o campo é corrigido.
  const result = wasSubmitted ? schema.safeParse(values) : null;
  const invalid = result?.error ? collectErrors(result.error) : null;

  const set: FormSetter<Values> = (changes) => {
    setValues((current) => ({
      ...current,
      ...(typeof changes === 'function' ? changes(current) : changes),
    }));
    setFailure(null);
  };

  /** Retorna os dados prontos para envio, ou `null` depois de marcar os campos com problema. */
  function validate(): z.output<Schema> | null {
    setWasSubmitted(true);
    setFailure(null);
    const { data, success } = schema.safeParse(values);
    return success ? data : null;
  }

  function showError(error: unknown) {
    setFailure({
      message: error instanceof Error ? error.message : 'Não foi possível concluir. Tente de novo.',
      fields: error instanceof ApiError ? error.fields : {},
    });
  }

  return {
    values,
    set,
    validate,
    showError,
    errors: invalid ?? failure?.fields ?? {},
    message: invalid ? 'Confira os campos destacados.' : (failure?.message ?? null),
  };
}
