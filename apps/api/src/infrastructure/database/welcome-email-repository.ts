import type { DatabaseSync } from 'node:sqlite';
import type { WelcomeEmailRepository } from '../../application/ports/repositories.ts';
import { makeEmailQueue } from './email-queue.ts';

interface WelcomeEmailRow {
  id: number;
  account_id: string;
  attempts: number;
}

export const makeWelcomeEmailRepository = (db: DatabaseSync): WelcomeEmailRepository =>
  makeEmailQueue(db, 'welcome_emails', (row: WelcomeEmailRow) => ({
    id: row.id,
    accountId: row.account_id,
    attempts: row.attempts,
  }));
