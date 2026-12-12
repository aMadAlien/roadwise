ALTER TABLE users ADD COLUMN IF NOT EXISTS visitor_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS users_visitor_id_unique
  ON users (visitor_id)
  WHERE visitor_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  telegram_id BIGINT NOT NULL REFERENCES users (telegram_id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auth_sessions_expires_at_idx
  ON auth_sessions (expires_at);
