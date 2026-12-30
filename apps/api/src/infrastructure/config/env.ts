import { z } from 'zod';

const optional = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('127.0.0.1'),
    PORT: z.coerce.number().int().default(3333),
    PUBLIC_URL: z.url().default('http://localhost:5173'),
    /**
     * Quantos proxies à frente da API são confiáveis para ler o IP real (ex.: `1` no Fly.io).
     * `true` confia em todos e deixa qualquer um forjar o IP; use só se souber o que está fazendo.
     */
    TRUST_PROXY: z
      .string()
      .regex(/^(true|false|\d+)$/, 'use true, false ou o número de proxies')
      .default('false')
      .transform((value) => (/^\d+$/.test(value) ? Number(value) : value === 'true')),
    DATA_DIR: z.string().default('./data'),
    /** `false` publica a loja como vitrine: catálogo no ar, compra só pelo WhatsApp. */
    SALES_OPEN: z.stringbool().default(true),
    PAYMENT_PROVIDER: z.enum(['fake', 'stone']).default('fake'),
    STONE_SECRET_KEY: optional,
    STONE_PUBLIC_KEY: optional,
    SHIPPING_PROVIDER: z.enum(['fake', 'melhor-envio']).default('fake'),
    MELHOR_ENVIO_URL: z.url().default('https://sandbox.melhorenvio.com.br'),
    MELHOR_ENVIO_TOKEN: optional,
    MELHOR_ENVIO_CONTACT: optional,
    /** Caixa da loja física (Balcão). Com as duas variáveis, o estoque passa a ser o de lá. */
    BALCAO_URL: optional.pipe(z.url().optional()),
    BALCAO_KEY: optional,
    /** `fake` grava os e-mails em `DATA_DIR/emails` em vez de enviar. */
    EMAIL_PROVIDER: z.enum(['fake', 'smtp']).default('fake'),
    EMAIL_FROM: optional,
    SMTP_HOST: optional,
    SMTP_PORT: z.coerce.number().int().default(587),
    SMTP_USER: optional,
    SMTP_PASSWORD: optional,
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
  })
  .superRefine((env, context) => {
    const required = (path: keyof typeof env, when: boolean, message: string) => {
      if (when && !env[path]) context.addIssue({ code: 'custom', path: [path], message });
    };
    const usesStone = env.PAYMENT_PROVIDER === 'stone';
    required('STONE_SECRET_KEY', usesStone, 'obrigatória com PAYMENT_PROVIDER=stone');
    required('STONE_PUBLIC_KEY', usesStone, 'obrigatória com PAYMENT_PROVIDER=stone');
    const usesMelhorEnvio = env.SHIPPING_PROVIDER === 'melhor-envio';
    required(
      'MELHOR_ENVIO_TOKEN',
      usesMelhorEnvio,
      'obrigatória com SHIPPING_PROVIDER=melhor-envio',
    );
    required('MELHOR_ENVIO_CONTACT', usesMelhorEnvio, 'e-mail técnico exigido pelo Melhor Envio');
    const usesSmtp = env.EMAIL_PROVIDER === 'smtp';
    for (const path of ['EMAIL_FROM', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD'] as const) {
      required(path, usesSmtp, 'obrigatória com EMAIL_PROVIDER=smtp');
    }
    // Sem nenhuma das duas, a loja funciona sem o botão do Google.
    const usesGoogle = Boolean(env.GOOGLE_CLIENT_ID || env.GOOGLE_CLIENT_SECRET);
    required('GOOGLE_CLIENT_ID', usesGoogle, 'falta para entrar com o Google');
    required('GOOGLE_CLIENT_SECRET', usesGoogle, 'falta para entrar com o Google');
    const usesBalcao = Boolean(env.BALCAO_URL || env.BALCAO_KEY);
    required('BALCAO_URL', usesBalcao, 'falta para ligar o estoque ao caixa');
    required('BALCAO_KEY', usesBalcao, 'chave criada em "Integrações" no caixa');
    // Na vitrine não há compra: pagamento e frete nunca são chamados, e o e-mail fica desligado.
    for (const path of ['PAYMENT_PROVIDER', 'SHIPPING_PROVIDER', 'EMAIL_PROVIDER'] as const) {
      if (env.NODE_ENV === 'production' && env.SALES_OPEN && env[path] === 'fake') {
        context.addIssue({
          code: 'custom',
          path: [path],
          message: 'simulador proibido em produção',
        });
      }
    }
  });

export type Env = z.output<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map(
    (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
  );
  throw new Error(`Configuração inválida:\n${problems.join('\n')}`);
}
