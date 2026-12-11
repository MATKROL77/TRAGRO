-- Pedidos de cotización del demo fibo Collect.
CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  config_json TEXT NOT NULL,
  price_json TEXT NOT NULL,
  client_total INTEGER,
  server_total INTEGER NOT NULL,
  totals_differ INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  company TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  country TEXT NOT NULL,
  message TEXT,
  consent INTEGER NOT NULL,
  locale TEXT,
  user_agent TEXT,
  status TEXT NOT NULL DEFAULT 'new'
);
CREATE INDEX IF NOT EXISTS quotes_created_at ON quotes (created_at);
