CREATE TABLE products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  lines TEXT NOT NULL,
  audiences TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents > 0),
  compare_at_price_cents INTEGER,
  images TEXT NOT NULL,
  weight_grams INTEGER NOT NULL,
  height_cm INTEGER NOT NULL,
  width_cm INTEGER NOT NULL,
  length_cm INTEGER NOT NULL,
  active INTEGER NOT NULL,
  featured INTEGER NOT NULL,
  search_text TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;

CREATE TABLE variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  sku TEXT NOT NULL COLLATE NOCASE UNIQUE,
  size TEXT NOT NULL,
  color TEXT NOT NULL,
  color_hex TEXT NOT NULL,
  stock INTEGER NOT NULL CHECK (stock >= 0)
) STRICT;
CREATE INDEX variants_by_product ON variants (product_id);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  checkout_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  total_cents INTEGER NOT NULL,
  coupon_code TEXT,
  payment_expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  -- Retrato completo do pedido; as colunas acima existem para busca e filtros.
  snapshot TEXT NOT NULL
) STRICT;
CREATE INDEX orders_by_status ON orders (status, created_at);

CREATE TABLE coupons (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  value INTEGER NOT NULL,
  min_subtotal_cents INTEGER NOT NULL,
  usage_limit INTEGER,
  used_count INTEGER NOT NULL,
  expires_at TEXT,
  active INTEGER NOT NULL
) STRICT;

CREATE TABLE pages (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  body TEXT NOT NULL,
  cover_url TEXT,
  published INTEGER NOT NULL,
  published_at TEXT
) STRICT;

CREATE TABLE subscribers (
  email TEXT PRIMARY KEY,
  subscribed_at TEXT NOT NULL
) STRICT;

CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL
) STRICT;

CREATE TABLE admins (
  email TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL
) STRICT;

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL REFERENCES admins (email) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
) STRICT;

-- Textos iniciais: precisam ser revisados com a cliente antes da publicação.
INSERT INTO pages (slug, title, body, updated_at) VALUES
  ('sobre', 'Sobre a SanMoove', 'Texto provisório. Conte aqui a história da marca, a loja física e o que move a SanMoove.', '2026-12-19T00:00:00.000Z'),
  ('contato', 'Contato', 'Fale com a gente pelo WhatsApp ou pelo e-mail que está no rodapé.', '2026-12-19T00:00:00.000Z'),
  ('trocas-e-devolucoes', 'Trocas e devoluções', '## Desistência da compra

Em compras pela internet, você pode desistir em até 7 dias corridos depois de receber o pedido, como prevê o artigo 49 do Código de Defesa do Consumidor.

## Trocas

Texto provisório. Defina aqui prazos, condições da peça e quem paga o envio.', '2026-12-19T00:00:00.000Z'),
  ('politica-de-privacidade', 'Política de privacidade', '## Quais dados usamos

Nome, e-mail, CPF, telefone e endereço, informados por você na compra, para processar o pagamento e entregar o pedido. Se você assinar as novidades, guardamos também o seu e-mail para esse envio.

## Com quem compartilhamos

Com o provedor de pagamento e com as transportadoras, apenas o necessário para concluir a compra. Os dados do cartão vão direto para o provedor de pagamento e não passam pela nossa loja.

## Seus direitos

Você pode pedir acesso, correção ou exclusão dos seus dados pelo nosso contato, como prevê a LGPD.

Texto provisório, sujeito a revisão.', '2026-12-19T00:00:00.000Z'),
  ('termos-de-uso', 'Termos de uso', 'Texto provisório. Descreva aqui as condições de compra, pagamento, entrega e uso do site.', '2026-12-19T00:00:00.000Z');
