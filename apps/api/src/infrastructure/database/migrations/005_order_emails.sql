-- Avisos por e-mail de cada etapa do pedido.
--
-- Como na fila do estoque, quem põe o aviso na fila é o próprio banco, na mesma transação que muda
-- o pedido: não há como confirmar um pagamento e esquecer de avisar. O envio é feito depois, pela
-- rotina da API, e um provedor de e-mail fora do ar não atrapalha a venda.

CREATE TABLE order_emails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  -- received, paid, preparing ou shipped
  kind TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  -- Vazio: pode sair já.
  next_attempt_at TEXT,
  sent_at TEXT,
  -- Preenchido quando a API desistiu de tentar.
  failed_reason TEXT,
  -- Cada aviso sai uma vez só por pedido.
  UNIQUE (order_id, kind)
) STRICT;
CREATE INDEX order_emails_to_send ON order_emails (id) WHERE sent_at IS NULL AND failed_reason IS NULL;

-- A cobrança foi criada e ainda falta pagar (Pix, boleto ou cartão em análise).
CREATE TRIGGER order_emails_on_charge
AFTER UPDATE OF snapshot ON orders
WHEN NEW.status = 'awaiting_payment'
  AND json_extract(OLD.snapshot, '$.payment.gatewayId') IS NULL
  AND json_extract(NEW.snapshot, '$.payment.gatewayId') IS NOT NULL
BEGIN
  INSERT OR IGNORE INTO order_emails (order_id, kind) VALUES (NEW.id, 'received');
END;

-- Pagamento que chega depois do cancelamento não gera aviso: a loja precisa conferir o estoque
-- antes de confirmar qualquer coisa ao cliente.
CREATE TRIGGER order_emails_on_status_change
AFTER UPDATE OF status ON orders
WHEN NEW.status <> OLD.status
  AND NEW.status IN ('paid', 'preparing', 'shipped')
  AND OLD.status <> 'canceled'
BEGIN
  INSERT OR IGNORE INTO order_emails (order_id, kind) VALUES (NEW.id, NEW.status);
END;
