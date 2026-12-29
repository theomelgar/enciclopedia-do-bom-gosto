-- ADR-006: token de agente (leitura, 90 dias, revogável, só hash guardado)

CREATE TABLE IF NOT EXISTS "api_token" (
  "id"           TEXT PRIMARY KEY,
  "user_id"      TEXT NOT NULL REFERENCES "app_user"("id") ON DELETE CASCADE,
  "name"         TEXT NOT NULL,
  "token_hash"   TEXT NOT NULL UNIQUE,
  "prefix"       TEXT NOT NULL,
  "scope"        TEXT NOT NULL DEFAULT 'read',
  "expires_at"   TIMESTAMP(3) NOT NULL,
  "last_used_at" TIMESTAMP(3),
  "revoked_at"   TIMESTAMP(3),
  "created_at"   TIMESTAMP(3) NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "api_token_user_id_idx" ON "api_token" ("user_id");
