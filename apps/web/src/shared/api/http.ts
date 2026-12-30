import type { ApiErrorBody } from '@sanmoove/contracts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;

  constructor(status: number, { code, message, fields = {} }: ApiErrorBody['error']) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

const OFFLINE = {
  code: 'offline',
  message: 'Sem conexão com a loja. Verifique sua internet e tente de novo.',
};
const UNKNOWN = {
  code: 'unknown',
  message: 'Algo falhou do nosso lado. Tente de novo em instantes.',
};

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
}

/** Único ponto de acesso à API. Toda falha sai daqui como `ApiError`, com mensagem pronta para a tela. */
export async function request<T>(
  path: string,
  { method = 'GET', body, headers }: RequestOptions = {},
): Promise<T> {
  const isForm = body instanceof FormData;
  const hasJson = body !== undefined && !isForm;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { ...(hasJson && { 'content-type': 'application/json' }), ...headers },
      ...(body !== undefined && { body: isForm ? body : JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, OFFLINE);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data?.error ?? UNKNOWN);
  return data as T;
}
