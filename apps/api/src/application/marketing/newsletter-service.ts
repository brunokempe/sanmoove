import { notFound } from '../../domain/errors.ts';
import type { Clock } from '../ports/gateways.ts';
import type { SubscriberRepository } from '../ports/repositories.ts';

export function makeNewsletterService({
  subscribers,
  clock,
}: {
  subscribers: SubscriberRepository;
  clock: Clock;
}) {
  return {
    list: () => subscribers.list(),
    subscribe: (email: string) => subscribers.add({ email, subscribedAt: clock().toISOString() }),
    async unsubscribe(email: string) {
      if (!(await subscribers.remove(email))) throw notFound('Inscrição');
    },
  };
}

export type NewsletterService = ReturnType<typeof makeNewsletterService>;
