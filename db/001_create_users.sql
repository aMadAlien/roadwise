CREATE TABLE IF NOT EXISTS users (
  telegram_id BIGINT PRIMARY KEY CHECK (telegram_id > 0),
  username TEXT,
  first_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
