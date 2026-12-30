import { linkGoogle, type Account, type GoogleIdentity } from '../../domain/account.ts';
import { DomainError } from '../../domain/errors.ts';
import type {
  Clock,
  GoogleGateway,
  GoogleHandshake,
  PasswordHasher,
  TokenGenerator,
} from '../ports/gateways.ts';
import type { AccountRepository } from '../ports/repositories.ts';

export const ACCOUNT_SESSION_DAYS = 30;
const DAY_MS = 24 * 3_600_000;

interface Dependencies {
  accounts: AccountRepository;
  google: GoogleGateway | null;
  passwords: PasswordHasher;
  tokens: TokenGenerator;
  clock: Clock;
}

export function makeAccountService({ accounts, google, passwords, tokens, clock }: Dependencies) {
  // Conferir contra um hash qualquer mantém o tempo de resposta igual quando o e-mail não existe.
  const decoyHash = passwords.hash(tokens.token());

  async function openSession({ id }: Account): Promise<string> {
    const token = tokens.token();
    const expiresAt = new Date(clock().getTime() + ACCOUNT_SESSION_DAYS * DAY_MS).toISOString();
    await accounts.createSession({ tokenHash: tokens.hash(token), accountId: id, expiresAt });
    return token;
  }

  async function create(data: Omit<Account, 'id' | 'createdAt'>): Promise<Account> {
    const account = { ...data, id: tokens.id(), createdAt: clock().toISOString() };
    await accounts.save(account);
    return account;
  }

  async function findOrCreateFromGoogle(identity: GoogleIdentity): Promise<Account> {
    const known = await accounts.findByGoogleId(identity.googleId);
    if (known) return known;
    const sameEmail = await accounts.findByEmail(identity.email);
    if (!sameEmail) return create({ ...identity, passwordHash: null });
    const linked = linkGoogle(sameEmail, identity);
    await accounts.save(linked);
    await accounts.deleteAllSessions(linked.id);
    return linked;
  }

  return {
    async register(input: { name: string; email: string; password: string }): Promise<string> {
      const { name, email, password } = input;
      const passwordHash = await passwords.hash(password);
      return openSession(await create({ name, email, passwordHash, googleId: null }));
    },

    async signIn(email: string, password: string): Promise<string> {
      const account = await accounts.findByEmail(email);
      const matches = await passwords.verify(password, account?.passwordHash ?? (await decoyHash));
      if (!account?.passwordHash || !matches) {
        throw new DomainError(
          'unauthorized',
          'invalid_credentials',
          'E-mail ou senha incorretos. Se você já entrou com o Google, use o botão dele.',
        );
      }
      return openSession(account);
    },

    /** `null` quando a loja não tem o login com Google configurado. */
    google: google && {
      start(): { url: string; handshake: GoogleHandshake } {
        const handshake = {
          state: tokens.token(),
          nonce: tokens.token(),
          codeVerifier: tokens.token(),
        };
        return { url: google.authorizationUrl(handshake), handshake };
      },
      async finish(code: string, handshake: GoogleHandshake): Promise<string> {
        const identity = await google.fetchIdentity(code, handshake);
        return openSession(await findOrCreateFromGoogle(identity));
      },
    },

    /** Conta de quem está navegando, ou `null` para visitantes. */
    identify: async (token: string | undefined): Promise<Account | null> =>
      token ? accounts.findBySession(tokens.hash(token), clock()) : null,
    signOut: (token: string) => accounts.deleteSession(tokens.hash(token)),
    remove: (id: string) => accounts.delete(id),
  };
}

export type AccountService = ReturnType<typeof makeAccountService>;
