CREATE TABLE IF NOT EXISTS auth_otps (
  target TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register', 'reset')),
  salt TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts SMALLINT NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  request_count SMALLINT NOT NULL DEFAULT 1 CHECK (request_count BETWEEN 1 AND 5),
  request_window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (target, purpose)
);

CREATE INDEX IF NOT EXISTS idx_auth_otps_expiry ON auth_otps (expires_at);
