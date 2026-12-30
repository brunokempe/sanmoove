import type { DatabaseSync } from 'node:sqlite';
import type { SettingsRepository } from '../../application/ports/repositories.ts';
import { DEFAULT_SETTINGS } from '../../domain/store-settings.ts';

export function makeSettingsRepository(db: DatabaseSync): SettingsRepository {
  return {
    async get() {
      const row = db.prepare('SELECT data FROM settings WHERE id = 1').get() as
        { data: string } | undefined;
      return { ...DEFAULT_SETTINGS, ...(row ? JSON.parse(row.data) : {}) };
    },
    async save(settings) {
      db.prepare(
        'INSERT INTO settings (id, data) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data',
      ).run(JSON.stringify(settings));
    },
  };
}
