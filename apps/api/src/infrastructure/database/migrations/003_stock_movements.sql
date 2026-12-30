-- Histórico dos ajustes de estoque feitos no painel. Guarda nome, SKU, tamanho e cor da época,
-- para o registro continuar legível mesmo se a peça for editada ou excluída depois.
CREATE TABLE stock_movements (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL,
  variant_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  sku TEXT NOT NULL,
  size TEXT NOT NULL,
  color TEXT NOT NULL,
  kind TEXT NOT NULL,
  change INTEGER NOT NULL,
  stock_after INTEGER NOT NULL CHECK (stock_after >= 0),
  note TEXT NOT NULL,
  author TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
CREATE INDEX stock_movements_by_date ON stock_movements (created_at);
CREATE INDEX stock_movements_by_variant ON stock_movements (variant_id, created_at);
