import {
  InventoryRejectedError,
  type Clock,
  type InventoryGateway,
  type Logger,
} from '../ports/gateways.ts';
import type { InventoryOutboxRepository } from '../ports/repositories.ts';

/** Envia no máximo isso por rodada; o resto vai na próxima, em ordem. */
const BATCH = 100;

interface Dependencies {
  outbox: InventoryOutboxRepository;
  gateway: InventoryGateway | null;
  clock: Clock;
  logger: Logger;
}

/**
 * Mantém o estoque do site igual ao do caixa da loja física (Balcão), que é o saldo de
 * referência: primeiro envia o que mudou aqui, depois copia o saldo de lá e, por fim, cadastra no
 * caixa as peças que só existem no site.
 */
export function makeInventorySync({ outbox, gateway, clock, logger }: Dependencies) {
  /** Peças que o caixa recusou na última rodada, para o painel mostrar. */
  let rejectedProducts: { name: string; reason: string }[] = [];

  async function publishMissing(connected: InventoryGateway, remoteSkus: string[]) {
    const { products, lastEntryId } = await outbox.unpublished(remoteSkus);
    const rejected: typeof rejectedProducts = [];
    for (const { missingSkus, ...product } of products) {
      try {
        await connected.publishProduct(product);
        await outbox.markPublished(missingSkus, lastEntryId);
      } catch (error) {
        if (!(error instanceof InventoryRejectedError)) throw error;
        rejected.push({ name: product.name, reason: error.message });
      }
    }
    rejectedProducts = rejected;
  }

  async function push(connected: InventoryGateway): Promise<boolean> {
    for (const entry of await outbox.pending(BATCH)) {
      try {
        const result = await connected.pushMovement(entry);
        await outbox.markSent(entry.id);
        if (result.shortfall !== 0) {
          logger.warn(
            { sku: entry.sku, shortfall: result.shortfall },
            'Venda do site maior que o estoque do caixa: confira a peça antes de enviar',
          );
        }
      } catch (error) {
        if (error instanceof InventoryRejectedError) {
          await outbox.markFailed(entry.id, error.message);
          continue;
        }
        // Sem conexão com o caixa: tenta de novo na próxima rodada, na mesma ordem.
        await outbox.markAttempt(entry.id);
        logger.warn({ err: error, sku: entry.sku }, 'Caixa da loja física fora do ar');
        return false;
      }
    }
    return true;
  }

  return {
    enabled: gateway !== null,

    /** Uma rodada completa. Só copia o saldo depois de enviar tudo o que estava na fila. */
    async run(): Promise<{ pushed: boolean; updated: number }> {
      if (!gateway) return { pushed: false, updated: 0 };
      if (!(await push(gateway))) return { pushed: false, updated: 0 };
      const remote = await gateway.fetchStock();
      const updated = await outbox.applyRemoteStock(remote, clock());
      await publishMissing(
        gateway,
        remote.map(({ sku }) => sku),
      );
      return { pushed: true, updated };
    },

    status: async () => ({ ...(await outbox.status()), rejectedProducts }),
    retryFailed: () => outbox.retryFailed(),
    discard: (id: number) => outbox.discard(id),
  };
}

export type InventorySync = ReturnType<typeof makeInventorySync>;
