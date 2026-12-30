import type { Clock, EmailMessage, Logger, Mailer } from '../ports/gateways.ts';
import type { EmailQueue, QueuedEmail } from '../ports/repositories.ts';

const BATCH = 20;
const MINUTE = 60_000;
/** Espera antes de cada nova tentativa; depois da última, a API desiste (cerca de 15 horas). */
const RETRY_DELAYS_MS = [1, 5, 30, 120, 720].map((minutes) => minutes * MINUTE);

interface Dependencies<Entry extends QueuedEmail> {
  queue: EmailQueue<Entry>;
  /** `null` quando o aviso perdeu o sentido: ele sai da fila sem ser enviado. */
  compose: (entry: Entry) => Promise<EmailMessage | null>;
  mailer: Mailer;
  clock: Clock;
  logger: Logger;
}

/** Envia o que está na fila. Uma falha não impede os outros avisos. */
export function makeSendQueue<Entry extends QueuedEmail>(dependencies: Dependencies<Entry>) {
  const { queue, compose, mailer, clock, logger } = dependencies;

  async function deliver(entry: Entry): Promise<void> {
    const message = await compose(entry);
    if (!message) return queue.discard(entry.id);
    try {
      await mailer.send(message);
    } catch (error) {
      logger.error({ err: error, subject: message.subject }, 'Falha ao enviar e-mail');
      const delay = RETRY_DELAYS_MS[entry.attempts];
      if (delay === undefined) {
        const reason = error instanceof Error ? error.message : 'Erro desconhecido';
        return queue.giveUp(entry.id, reason);
      }
      return queue.retryLater(entry.id, new Date(clock().getTime() + delay));
    }
    await queue.markSent(entry.id, clock());
  }

  return async function sendPending(): Promise<void> {
    for (const entry of await queue.due(clock(), BATCH)) await deliver(entry);
  };
}
