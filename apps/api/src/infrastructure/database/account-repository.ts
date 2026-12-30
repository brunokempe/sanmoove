import type { DatabaseSync } from 'node:sqlite';
import type { AccountRepository } from '../../application/ports/repositories.ts';
import type { Account } from '../../domain/account.ts';
import { DomainError } from '../../domain/errors.ts';
import { isUniqueViolation } from './connection.ts';

const COLUMNS = `a.id, a.name, a.email, a.password_hash AS passwordHash, a.google_id AS googleId,
  a.created_at AS createdAt`;

const toAccount = (row: unknown) => (row as Account | undefined) ?? null;

export function makeAccountRepository(db: DatabaseSync): AccountRepository {
  const findOne = (column: 'id' | 'email' | 'google_id', value: string) =>
    toAccount(db.prepare(`SELECT ${COLUMNS} FROM accounts a WHERE ${column} = ?`).get(value));

  return {
    async findById(id) {
      return findOne('id', id);
    },
    async findByEmail(email) {
      return findOne('email', email);
    },
    async findByGoogleId(googleId) {
      return findOne('google_id', googleId);
    },
    async save({ id, name, email, passwordHash, googleId, createdAt }) {
      try {
        db.prepare(
          `INSERT INTO accounts (id, name, email, password_hash, google_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET name = excluded.name, email = excluded.email,
             password_hash = excluded.password_hash, google_id = excluded.google_id`,
        ).run(id, name, email, passwordHash, googleId, createdAt);
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        throw new DomainError('conflict', 'email_exists', 'Já existe uma conta com esse e-mail.');
      }
    },
    async delete(id) {
      db.prepare('DELETE FROM accounts WHERE id = ?').run(id);
    },
    async createSession({ tokenHash, accountId, expiresAt }) {
      db.prepare('DELETE FROM account_sessions WHERE expires_at <= ?').run(
        new Date().toISOString(),
      );
      db.prepare(
        'INSERT INTO account_sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)',
      ).run(tokenHash, accountId, expiresAt);
    },
    async findBySession(tokenHash, now) {
      return toAccount(
        db
          .prepare(
            `SELECT ${COLUMNS} FROM account_sessions s JOIN accounts a ON a.id = s.account_id
             WHERE s.token_hash = ? AND s.expires_at > ?`,
          )
          .get(tokenHash, now.toISOString()),
      );
    },
    async deleteSession(tokenHash) {
      db.prepare('DELETE FROM account_sessions WHERE token_hash = ?').run(tokenHash);
    },
    async deleteAllSessions(accountId) {
      db.prepare('DELETE FROM account_sessions WHERE account_id = ?').run(accountId);
    },
  };
}
