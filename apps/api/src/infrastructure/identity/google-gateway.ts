import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { GoogleGateway } from '../../application/ports/gateways.ts';

const AUTHORIZATION_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const TIMEOUT_MS = 10_000;

const claimsSchema = z.object({
  iss: z.enum(['https://accounts.google.com', 'accounts.google.com']),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  sub: z.string().min(1),
  email: z.email().toLowerCase(),
  email_verified: z.literal(true),
  name: z.string().optional(),
});

const toCodeChallenge = (verifier: string) =>
  createHash('sha256').update(verifier).digest('base64url');

/**
 * Confere os dados do `id_token`. A assinatura não precisa ser verificada porque o token
 * vem direto do Google por HTTPS, e não pelo navegador (OpenID Connect Core, 3.1.3.7).
 */
export function readIdToken(
  idToken: string,
  expected: { clientId: string; nonce: string; now: Date },
) {
  const payload = Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8');
  const claims = claimsSchema.parse(JSON.parse(payload));
  if (claims.aud !== expected.clientId) throw new Error('id_token emitido para outro aplicativo');
  if (claims.nonce !== expected.nonce) throw new Error('id_token de outra tentativa de login');
  if (claims.exp * 1000 <= expected.now.getTime()) throw new Error('id_token vencido');
  const name = claims.name?.trim() || claims.email.split('@')[0] || claims.email;
  return { googleId: claims.sub, email: claims.email, name: name.slice(0, 64) };
}

interface Options {
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
}

export function makeGoogleGateway({ clientId, clientSecret, callbackUrl }: Options): GoogleGateway {
  return {
    authorizationUrl({ state, nonce, codeVerifier }) {
      const query = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callbackUrl,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        nonce,
        code_challenge: toCodeChallenge(codeVerifier),
        code_challenge_method: 'S256',
        prompt: 'select_account',
      });
      return `${AUTHORIZATION_URL}?${query}`;
    },
    async fetchIdentity(code, { nonce, codeVerifier }) {
      const response = await fetch(TOKEN_URL, {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: callbackUrl,
          code_verifier: codeVerifier,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`Google respondeu ${response.status} ao trocar o código`);
      const { id_token } = z.object({ id_token: z.string() }).parse(await response.json());
      return readIdToken(id_token, { clientId, nonce, now: new Date() });
    },
  };
}
