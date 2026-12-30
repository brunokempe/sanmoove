import { createTransport } from 'nodemailer';
import { EMAIL_LOGO_CID, type Mailer } from '../../application/ports/gateways.ts';
import { LOGO_PATH } from './logo.ts';

const TIMEOUT_MS = 15_000;

interface Options {
  host: string;
  port: number;
  user: string;
  password: string;
  /** Remetente, como `SanMoove <pedidos@sanmoove.com>`. */
  from: string;
}

/** Qualquer provedor que aceite SMTP (Resend, Brevo, Google Workspace…). */
export function makeSmtpMailer({ host, port, user, password, from }: Options): Mailer {
  const transport = createTransport({
    host,
    port,
    // Na 465 a conexão já nasce cifrada; nas outras, exige a troca para TLS antes da senha.
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass: password },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
  return {
    async send({ to, subject, html, text, replyTo }) {
      await transport.sendMail({
        from,
        to,
        subject,
        html,
        text,
        ...(replyTo && { replyTo }),
        // Vai junto com a mensagem: aparece mesmo quando o programa bloqueia imagens da internet.
        attachments: [
          {
            filename: 'sanmoove.png',
            path: LOGO_PATH,
            cid: EMAIL_LOGO_CID,
            contentDisposition: 'inline',
          },
        ],
        headers: { 'Auto-Submitted': 'auto-generated' },
      });
    },
  };
}
