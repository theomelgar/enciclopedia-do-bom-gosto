"use client";

// Retrospectiva pessoal (Theo, 2026-12-29 às 19:01 desenho; 19:57 "a
// retrospectiva você pode colocar sim já", sazonalidade fora): só os
// dados do próprio Space, ano em números calmos, mês a mês com cards,
// destaques e quero ir pendente como convite. Sem comparação social,
// sem mecânica de retenção.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRetrospective } from "@/hooks/use-retrospective";
import { RecommendationCard } from "@/components/RecommendationCard";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { RecommendationCardsSkeleton, Skeleton } from "@/components/Skeleton";
import { openQuickAdd } from "@/lib/quick-add";

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export default function RetrospectivaPage() {
  const router = useRouter();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const { data, isLoading, error, refetch } = useRetrospective(year);

  const byMonth = useMemo(() => {
    const groups = new Map<number, NonNullable<typeof data>["experiences"]>();
    for (const e of data?.experiences ?? []) {
      const month = new Date(e.visitedAt).getUTCMonth();
      groups.set(month, [...(groups.get(month) ?? []), e]);
    }
    return [...groups.entries()].sort(([a], [b]) => a - b);
  }, [data]);

  const highlights = useMemo(() => {
    const seen = new Set<string>();
    return [...(data?.experiences ?? [])]
      .sort((a, b) => Number(b.rating) - Number(a.rating))
      .filter((e) => {
        if (seen.has(e.recommendation.id)) return false;
        seen.add(e.recommendation.id);
        return true;
      })
      .slice(0, 4);
  }, [data]);

  return (
    <main id="conteudo" tabIndex={-1} className="flex min-h-screen flex-col gap-6 p-4">
      <header className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Voltar"
          onClick={() => router.back()}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-2xl"
        >
          <span aria-hidden="true">←</span>
        </button>
        <h1 className="font-display text-xl text-text">Retrospectiva {year}</h1>
      </header>

      <div className="flex gap-2" role="group" aria-label="Ano da retrospectiva">
        {[currentYear - 1, currentYear].map((y) => (
          <button
            key={y}
            type="button"
            aria-pressed={year === y}
            onClick={() => setYear(y)}
            className={`min-h-11 flex-1 rounded-full border px-3 text-sm active:scale-[0.98] ${
              year === y
                ? "border-primary bg-primary font-semibold text-white"
                : "border-neutral/75 bg-surface text-text"
            }`}
          >
            {y}
          </button>
        ))}
      </div>

      {isLoading && (
        <div role="status" aria-label="Carregando retrospectiva" className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <RecommendationCardsSkeleton />
        </div>
      )}
      {error && !data && (
        <ErrorState
          message="Não deu pra carregar a retrospectiva agora. Confira sua conexão e tente de novo."
          onRetry={() => refetch()}
        />
      )}

      {data && data.totals.experiences === 0 && (
        <EmptyState
          message={`Nenhuma experiência registrada em ${year} ainda. A retrospectiva nasce das datas das experiências.`}
          actionLabel="Criar recomendação"
          onAction={() => openQuickAdd()}
        />
      )}

      {data && data.totals.experiences > 0 && (
        <>
          <section aria-label="O ano em números" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [data.totals.experiences, data.totals.experiences === 1 ? "experiência" : "experiências"],
              [data.totals.recommendations, data.totals.recommendations === 1 ? "item experimentado" : "itens experimentados"],
              [data.totals.places, data.totals.places === 1 ? "lugar" : "lugares"],
              [
                data.totals.averageRating != null
                  ? data.totals.averageRating.toLocaleString("pt-BR", { minimumFractionDigits: 1 })
                  : "—",
                "nota média de 5",
              ],
            ].map(([value, label]) => (
              <div key={label} className="rounded-2xl bg-surface px-4 py-5 text-center">
                <p className="font-display text-3xl text-text">{value}</p>
                <p className="mt-1 text-sm text-neutral">{label}</p>
              </div>
            ))}
          </section>

          {highlights.length > 0 && (
            <section aria-labelledby="retro-destaques" className="flex flex-col gap-3">
              <h2 id="retro-destaques" className="font-display text-base text-text">
                Destaques do ano
              </h2>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {highlights.map((e) => (
                  <li key={e.id} className="flex flex-col gap-1">
                    <RecommendationCard
                      recommendation={e.recommendation}
                      href={`/recomendacoes/${e.recommendation.id}`}
                    />
                    {e.comment && (
                      <blockquote className="whitespace-pre-wrap text-sm text-text">
                        {e.comment}
                      </blockquote>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {byMonth.map(([month, experiences]) => (
            <section key={month} aria-labelledby={`retro-mes-${month}`} className="flex flex-col gap-3">
              <h2 id={`retro-mes-${month}`} className="font-display text-base capitalize text-text">
                {MONTHS[month]}
                <span className="ml-2 text-sm font-normal text-neutral">
                  {experiences.length} {experiences.length === 1 ? "experiência" : "experiências"}
                </span>
              </h2>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {experiences.map((e) => (
                  <li key={e.id} className="flex flex-col gap-1">
                    <RecommendationCard
                      recommendation={e.recommendation}
                      href={`/recomendacoes/${e.recommendation.id}`}
                    />
                    <p className="text-sm text-neutral">
                      {new Date(e.visitedAt).toLocaleDateString("pt-BR", {
                        day: "numeric",
                        month: "short",
                        timeZone: "UTC",
                      })}
                      {e.place ? ` · ${e.place.name}` : ""}
                    </p>
                    {/* Comentário da experiência junto do card (Theo,
                        2026-12-29 às 20:22: "colocando os comentários
                        da experiência do item. Não só jogar a foto"). */}
                    {e.comment && (
                      <blockquote className="whitespace-pre-wrap text-sm text-text">
                        {e.comment}
                      </blockquote>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      {data && data.wantPending.length > 0 && (
        <section aria-labelledby="retro-quero-ir" className="flex flex-col gap-3">
          <h2 id="retro-quero-ir" className="font-display text-base text-text">
            Ainda quero ir
          </h2>
          <p className="text-sm text-neutral">
            Ficou para depois, sem cobrança: quando der, eles estão aqui.
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {data.wantPending.map((rec) => (
              <li key={rec.id}>
                <RecommendationCard recommendation={rec} href={`/recomendacoes/${rec.id}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link
        href="/busca"
        className="flex min-h-11 items-center justify-center text-sm font-medium text-primary-accent"
      >
        Ver tudo na Busca <span aria-hidden="true">→</span>
      </Link>
    </main>
  );
}
