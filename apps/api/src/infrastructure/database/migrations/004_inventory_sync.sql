-- Ligação com o estoque do caixa da loja física (Balcão).
--
-- Toda mudança de saldo feita aqui (venda do site, cancelamento, ajuste no painel) entra numa fila
-- pelo próprio banco, na mesma transação que mudou o saldo: não há como mudar o estoque e esquecer
-- de avisar. Quem envia a fila e traz o saldo do caixa é a rotina de sincronização da API.

CREATE TABLE inventory_sync (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  -- 1 quando a loja está ligada ao Balcão; sem isso a fila não recebe nada.
  enabled INTEGER NOT NULL DEFAULT 0,
  -- 1 só durante a cópia do saldo que veio do Balcão, que não deve voltar para ele.
  pulling INTEGER NOT NULL DEFAULT 0,
  last_pull_at TEXT
) STRICT;
INSERT INTO inventory_sync (id) VALUES (1);

CREATE TABLE inventory_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Gerada uma vez por mudança: reenviar depois de uma falha não baixa o estoque duas vezes.
  idempotency_key TEXT NOT NULL UNIQUE,
  sku TEXT NOT NULL,
  change INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  -- Recusada pelo Balcão (SKU que não existe lá, por exemplo): fica parada até alguém conferir.
  failed_reason TEXT
) STRICT;
CREATE INDEX inventory_outbox_by_sku ON inventory_outbox (sku);

CREATE TRIGGER inventory_outbox_on_stock_change
AFTER UPDATE OF stock ON variants
WHEN NEW.stock <> OLD.stock
  AND (SELECT enabled = 1 AND pulling = 0 FROM inventory_sync WHERE id = 1)
BEGIN
  INSERT INTO inventory_outbox (idempotency_key, sku, change, created_at)
  VALUES ('sanmoove-' || lower(hex(randomblob(16))), NEW.sku, NEW.stock - OLD.stock,
          strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
END;
