import type { DatabaseSync } from 'node:sqlite';
import type { AdminRepository } from '../../application/ports/repositories.ts';
import { runInTransaction } from './connection.ts';

export function makeAdminRepository(db: DatabaseSync): AdminRepository {
  return {
    async findByEmail(email) {
      const row = db
        .prepare('SELECT email, password_hash AS passwordHash FROM admins WHERE email = ?')
        .get(email);
      return (row as { email: string; passwordHash: string } | undefined) ?? null;
    },
    async save({ email, passwordHash }) {
      runInTransaction(db, () => {
        db.prepare(
          'INSERT INTO admins (email, password_hash) VALUES (?, ?) ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash',
        ).run(email, passwordHash);
        // Trocar a senha encerra os acessos abertos com a senha antiga.
        db.prepare('DELETE FROM sessions WHERE email = ?').run(email);
      });
    },
    async createSession({ tokenHash, email, expiresAt }) {
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
      db.prepare('INSERT INTO sessions (token_hash, email, expires_at) VALUES (?, ?, ?)').run(
        tokenHash,
        email,
        expiresAt,
      );
    },
    async findSession(tokenHash, now) {
      const row = db
        .prepare('SELECT email FROM sessions WHERE token_hash = ? AND expires_at > ?')
        .get(tokenHash, now.toISOString());
      return (row as { email: string } | undefined) ?? null;
    },
    async deleteSession(tokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    },
  };
}
