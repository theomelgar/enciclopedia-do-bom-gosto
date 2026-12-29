-- ADR-006, reversão de Theo em 2026-12-29 às 20:28: "O recomendado
-- seria deixar sem tempo de expiração." / "Sim." Token de agente passa
-- a não expirar; revogação e último uso no Perfil continuam valendo.
-- expires_at vira anulável (nulo = não expira) e os tokens já gerados
-- e não revogados perdem o prazo de 90 dias, sem apagar nada.

ALTER TABLE "api_token" ALTER COLUMN "expires_at" DROP NOT NULL;

UPDATE "api_token" SET "expires_at" = NULL WHERE "revoked_at" IS NULL;
