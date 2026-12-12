CREATE TABLE IF NOT EXISTS user_storage (
  telegram_id BIGINT NOT NULL REFERENCES users (telegram_id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL CHECK (
    storage_key ~ '^(roadwise-|roadwise_)[A-Za-z0-9_-]{1,120}$'
    AND storage_key NOT LIKE 'roadwise-sync-%'
  ),
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (telegram_id, storage_key)
);
