CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  google_id TEXT UNIQUE,
  created_at TEXT NOT NULL
) STRICT;

CREATE TABLE account_sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
) STRICT;

-- Os pedidos continuam existindo quando a conta é excluída.
ALTER TABLE orders ADD COLUMN account_id TEXT REFERENCES accounts (id) ON DELETE SET NULL;
CREATE INDEX orders_by_account ON orders (account_id, created_at);

UPDATE pages SET body = replace(
  body,
  'Se você assinar as novidades',
  'Se você criar uma conta, guardamos seu nome, e-mail e o histórico de compras; ao entrar com o Google, usamos somente o nome, o e-mail e o identificador da sua conta nele. Você pode excluir a conta quando quiser, na página da sua conta. Se você assinar as novidades'
) WHERE slug = 'politica-de-privacidade';
