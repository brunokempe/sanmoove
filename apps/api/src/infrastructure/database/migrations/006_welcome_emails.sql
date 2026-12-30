-- Boas-vindas a quem cria conta, na mesma lógica de `order_emails`: o banco põe na fila junto com o
-- cadastro e a API envia depois. Contas que já existiam não entram.
CREATE TABLE welcome_emails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts (id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT,
  sent_at TEXT,
  failed_reason TEXT
) STRICT;
CREATE INDEX welcome_emails_to_send ON welcome_emails (id) WHERE sent_at IS NULL AND failed_reason IS NULL;

CREATE TRIGGER welcome_emails_on_account
AFTER INSERT ON accounts
BEGIN
  INSERT INTO welcome_emails (account_id) VALUES (NEW.id);
END;
