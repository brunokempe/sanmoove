import type { Account } from '../../domain/account.ts';
import type { StoreSettings } from '../../domain/store-settings.ts';
import { renderEmail, storeUrl } from '../email/email-layout.ts';
import { makeSendQueue } from '../email/send-queue.ts';
import type { Clock, EmailMessage, Logger, Mailer } from '../ports/gateways.ts';
import type {
  AccountRepository,
  SettingsRepository,
  WelcomeEmailRepository,
} from '../ports/repositories.ts';

/** Boas-vindas atrasadas só confundem, como quando o envio é configurado dias depois. */
const MAX_AGE_MS = 2 * 24 * 3_600_000;

interface Dependencies {
  emails: WelcomeEmailRepository;
  accounts: AccountRepository;
  settings: SettingsRepository;
  mailer: Mailer;
  publicUrl: string;
  /** Na vitrine não há pedidos no site, então o e-mail não fala deles. */
  salesOpen: boolean;
  clock: Clock;
  logger: Logger;
}

const welcomeEmail = (
  { name, email }: Account,
  settings: StoreSettings,
  publicUrl: string,
  salesOpen: boolean,
): EmailMessage =>
  renderEmail(
    {
      to: email,
      customerName: name,
      subject: 'Boas-vindas à SanMoove!',
      title: 'Que bom ter você com a gente!',
      paragraphs: [
        'Sua conta na SanMoove está pronta.',
        ...(salesOpen
          ? [
              'Com ela, você acompanha seus pedidos em qualquer aparelho e não precisa digitar o endereço de novo a cada compra.',
            ]
          : []),
        'Não foi você quem criou esta conta? Fale com a gente.',
      ],
      action: { label: 'Conhecer as peças', url: storeUrl(publicUrl, '/produtos') },
    },
    settings,
  );

export function makeWelcomeEmails(dependencies: Dependencies) {
  const { emails, accounts, settings, mailer, publicUrl, salesOpen, clock, logger } = dependencies;
  return {
    sendPending: makeSendQueue({
      queue: emails,
      mailer,
      clock,
      logger,
      async compose({ accountId }) {
        const account = await accounts.findById(accountId);
        if (!account) return null;
        const age = clock().getTime() - Date.parse(account.createdAt);
        if (age > MAX_AGE_MS) return null;
        return welcomeEmail(account, await settings.get(), publicUrl, salesOpen);
      },
    }),
  };
}

export type WelcomeEmails = ReturnType<typeof makeWelcomeEmails>;
