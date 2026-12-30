import { createInterface } from 'node:readline/promises';
import { email as emailSchema } from '@sanmoove/contracts';
import { DomainError } from '../domain/errors.ts';
import { loadEnv } from '../infrastructure/config/env.ts';
import { makeContainer } from './container.ts';

/** Cria o acesso ao painel ou troca a senha de um e-mail que já existe. */
const prompt = createInterface({ input: process.stdin, output: process.stdout });
const container = makeContainer(loadEnv(), console);
try {
  const email = emailSchema.parse(await prompt.question('E-mail do painel: '));
  await container.services.access.register(
    email,
    await prompt.question('Senha (mínimo de 12 caracteres): '),
  );
  console.log('Acesso salvo.');
} catch (error) {
  console.error(error instanceof DomainError ? error.message : error);
  process.exitCode = 1;
} finally {
  prompt.close();
  container.close();
}
