-- Theo, 2026-12-29 às 20:23–20:25: item com experiência não pode
-- continuar "quero ir" — vai para "Já foi". Veredito sugerido pela
-- nota média (4–5 Recomendo, 3 Só em emergência, 1–2 Não recomendo),
-- editável a qualquer momento, nunca bloqueado. Esta migration acerta
-- os dados que já existiam inconsistentes (experiência registrada sem
-- sair do WANT_TO_TRY e/ou sem veredito); daqui em diante quem garante
-- é ExperiencesService.create/update. DISCARDED não é tocado.

UPDATE "recommendation" r
SET
  "status" = 'EXPERIENCED',
  "verdict" = COALESCE(r."verdict", CASE
    WHEN ROUND(agg.avg_rating) >= 4 THEN 'RECOMMEND'::"Verdict"
    WHEN ROUND(agg.avg_rating) = 3 THEN 'EMERGENCY_ONLY'::"Verdict"
    ELSE 'NOT_RECOMMEND'::"Verdict"
  END),
  "rating" = COALESCE(r."rating", ROUND(agg.avg_rating::numeric, 1)),
  "first_experienced_at" = COALESCE(r."first_experienced_at", agg.first_at),
  "last_experienced_at" = COALESCE(r."last_experienced_at", agg.last_at)
FROM (
  SELECT
    "recommendation_id",
    AVG("rating") AS avg_rating,
    MIN("visited_at") AS first_at,
    MAX("visited_at") AS last_at
  FROM "experience"
  GROUP BY "recommendation_id"
) agg
WHERE agg."recommendation_id" = r."id"
  AND r."status" = 'WANT_TO_TRY';

UPDATE "recommendation" r
SET "verdict" = CASE
    WHEN ROUND(agg.avg_rating) >= 4 THEN 'RECOMMEND'::"Verdict"
    WHEN ROUND(agg.avg_rating) = 3 THEN 'EMERGENCY_ONLY'::"Verdict"
    ELSE 'NOT_RECOMMEND'::"Verdict"
  END
FROM (
  SELECT "recommendation_id", AVG("rating") AS avg_rating
  FROM "experience"
  GROUP BY "recommendation_id"
) agg
WHERE agg."recommendation_id" = r."id"
  AND r."status" = 'EXPERIENCED'
  AND r."verdict" IS NULL;
