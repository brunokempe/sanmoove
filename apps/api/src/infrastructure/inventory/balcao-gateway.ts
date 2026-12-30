import { InventoryRejectedError, type InventoryGateway } from '../../application/ports/gateways.ts';

const TIMEOUT_MS = 8_000;
const PAGE_SIZE = 100;

interface Options {
  baseUrl: string;
  /** Chave criada em "Integrações" no Balcão. Fica só no servidor. */
  apiKey: string;
}

interface StockPage {
  items: { sku: string; stock: number }[];
  total: number;
}

/** API de integração v1 do Balcão, o caixa da loja física. */
export function makeBalcaoGateway({ baseUrl, apiKey }: Options): InventoryGateway {
  const root = `${baseUrl.replace(/\/$/, '')}/api/integration/v1`;

  async function call(path: string, body?: object): Promise<Response> {
    return fetch(`${root}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: `Bearer ${apiKey}`,
        ...(body && { 'content-type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  }

  async function failure(response: Response): Promise<Error> {
    const data = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    const message = data?.error?.message ?? `Balcão respondeu ${response.status}`;
    // Chave errada ou servidor com problema: vale tentar de novo depois de corrigir.
    const retryable = response.status === 401 || response.status === 429 || response.status >= 500;
    return retryable ? new Error(message) : new InventoryRejectedError(message);
  }

  return {
    async pushMovement({ idempotencyKey, sku, change }) {
      const response = await call('/movements', { idempotencyKey, code: sku, change });
      if (!response.ok) throw await failure(response);
      return (await response.json()) as { stock: number; shortfall: number };
    },

    async publishProduct({ name, priceCents, variants }) {
      const response = await call('/products', { name, priceCents, variants });
      if (!response.ok) throw await failure(response);
    },

    async fetchStock() {
      const items: StockPage['items'] = [];
      for (let page = 1; ; page += 1) {
        const response = await call(`/stock?page=${page}&pageSize=${PAGE_SIZE}`);
        if (!response.ok) throw await failure(response);
        const data = (await response.json()) as StockPage;
        items.push(...data.items.map(({ sku, stock }) => ({ sku, stock })));
        if (data.items.length === 0 || items.length >= data.total) return items;
      }
    },
  };
}
