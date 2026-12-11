-- Pedidos del configurador Piersanti (demo). Sin datos de pago; consentimiento obligatorio.
CREATE TABLE IF NOT EXISTS pedidos (
  ref TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  config_json TEXT NOT NULL,
  price_json TEXT NOT NULL,
  total_usd INTEGER NOT NULL,
  client_total_usd INTEGER,
  total_mismatch INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  company TEXT,
  phone TEXT,
  email TEXT,
  locality TEXT,
  message TEXT,
  consent INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'nuevo'
);
CREATE INDEX IF NOT EXISTS pedidos_created ON pedidos (created_at);
