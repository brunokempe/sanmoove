import { DomainError } from '../../domain/errors.ts';
import type { Clock, PasswordHasher, TokenGenerator } from '../ports/gateways.ts';
import type { AdminRepository } from '../ports/repositories.ts';

export const SESSION_HOURS = 12;
const MIN_PASSWORD_LENGTH = 12;

interface Dependencies {
  admins: AdminRepository;
  passwords: PasswordHasher;
  tokens: TokenGenerator;
  clock: Clock;
}

const unauthorized = (message: string) => new DomainError('unauthorized', 'unauthorized', message);

export function makeAccessService({ admins, passwords, tokens, clock }: Dependencies) {
  // Conferir contra um hash qualquer mantém o tempo de resposta igual quando o e-mail não existe.
  const decoyHash = passwords.hash(tokens.token());

  return {
    async register(email: string, password: string) {
      if (password.length < MIN_PASSWORD_LENGTH) {
        throw new DomainError(
          'invalid',
          'weak_password',
          `A senha precisa de ao menos ${MIN_PASSWORD_LENGTH} caracteres.`,
        );
      }
      await admins.save({
        email: email.toLowerCase(),
        passwordHash: await passwords.hash(password),
      });
    },
    async signIn(email: string, password: string): Promise<string> {
      const admin = await admins.findByEmail(email);
      const matches = await passwords.verify(password, admin?.passwordHash ?? (await decoyHash));
      if (!admin || !matches) throw unauthorized('E-mail ou senha incorretos.');
      const token = tokens.token();
      const expiresAt = new Date(clock().getTime() + SESSION_HOURS * 3_600_000).toISOString();
      await admins.createSession({ tokenHash: tokens.hash(token), email: admin.email, expiresAt });
      return token;
    },
    async authenticate(token: string | undefined): Promise<{ email: string }> {
      const session = token ? await admins.findSession(tokens.hash(token), clock()) : null;
      if (!session) throw unauthorized('Entre no painel para continuar.');
      return session;
    },
    signOut: (token: string) => admins.deleteSession(tokens.hash(token)),
  };
}

export type AccessService = ReturnType<typeof makeAccessService>;
