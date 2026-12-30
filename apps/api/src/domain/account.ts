export interface Account {
  id: string;
  name: string;
  email: string;
  /** `null` para quem só entra com o Google. */
  passwordHash: string | null;
  googleId: string | null;
  createdAt: string;
}

export interface GoogleIdentity {
  googleId: string;
  email: string;
  name: string;
}

/**
 * Une a conta existente ao Google. A loja não confirma e-mails, então alguém pode ter criado
 * a conta com o e-mail de outra pessoa; quem prova a posse é o Google, e a senha antiga deixa de valer.
 */
export const linkGoogle = (account: Account, { googleId }: GoogleIdentity): Account => ({
  ...account,
  googleId,
  passwordHash: null,
});
