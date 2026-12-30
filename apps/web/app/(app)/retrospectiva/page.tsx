"use client";

// Retrospectiva pessoal (Theo, 2026-12-29 às 19:01 desenho; 19:57 "a
// retrospectiva você pode colocar sim já", sazonalidade fora): só os
// dados do próprio Space, ano em números calmos, mês a mês com cards,
// destaques e quero ir pendente como convite. Sem comparação social,
// sem mecânica de retenção.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRetrospective, type RetrospectiveExperience } from "@/hooks/use-retrospective";
import { AvatarPhoto } from "@/components/AvatarPhoto";
import { ImageIcon } from "lucide-react";
import { RecommendationCard } from "@/components/RecommendationCard";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState, StaleDataNotice } from "@/components/ErrorState";
import { RecommendationCardsSkeleton, Skeleton } from "@/components/Skeleton";
import { openQuickAdd } from "@/lib/quick-add";

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

const VERDICT_LABEL: Record<string, string> = {
  RECOMMEND: "Recomendo",
  EMERGENCY_ONLY: "Só em emergência",
  NOT_RECOMMEND: "Não recomendo",
};

// Experiência da retrospectiva refeita (Theo, 2026-12-29 às 21:04):
// o comentário estava "simplesmente jogado, sem conexão nenhuma com a
// experiência em si". Agora é uma peça só, mais estilizada por ser
// retrospectiva: foto grande com nome e nota/veredito, abaixo quem
// viveu com avatar, data (e lugar) e o comentário inteiro como parte
// da experiência.
function RetrospectiveExperienceCard({
  experience: e,
  hideDate = false,
  highlightLabel,
}: {
  experience: RetrospectiveExperience;
  hideDate?: boolean;
  highlightLabel?: string;
}) {
  const photo = e.recommendation.photos[0]?.url;
  const verdict = e.recommendation.verdict ? VERDICT_LABEL[e.recommendation.verdict] : null;
  const rating = Number(e.rating);
  const ratingLabel = Number.isFinite(rating)
    ? rating.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : null;
  const date = new Date(e.visitedAt).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  // Base de hoje, sem inventar (Theo, 2026-12-29 às 21:29-21:31:
  // "pega como base o que tem hoje", "Usa a base por favor").
  // Destaque volta ao desenho de produção: foto h-36, título e nome
  // dentro da imagem. Só sai a nota/veredito da imagem e da pílula
  // (21:23: a nota sobrepunha o nome; 21:29: "tira a nota e o
  // veredito da imagem"; 21:29: fora da pílula), que passa a texto
  // simples embaixo da foto. Cronologia intocada.
  const photoClassName = `group relative block w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-accent active:scale-[0.99] ${highlightLabel ? "h-36" : "h-52"}`;
  const photoContent = (
    <>
        {photo ? (
          <img
            src={photo}
            alt={`Foto de ${e.recommendation.name}`}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-primary/15 pb-10">
            <ImageIcon aria-hidden="true" size={64} strokeWidth={1.25} className="text-primary-accent/70" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
        {/* Destaque na base exata de produção (print de Theo,
            2026-12-29 às 21:33): título em pílula bordô no topo da
            imagem e nome embaixo dela, como hoje. Só desce a
            avaliação e o veredito para fora da imagem, sem pílula.
            Nada mais muda. */}
        {highlightLabel ? (
          <>
            <p className="absolute left-3.5 top-3.5 rounded-full bg-primary px-4 py-1.5 font-display text-lg font-bold text-white shadow-sm">
              {highlightLabel}
            </p>
            <p aria-hidden="true" className="absolute bottom-3.5 left-4 right-4 line-clamp-2 font-display text-xl leading-tight text-white drop-shadow-sm">
              {e.recommendation.name}
            </p>
          </>
        ) : (
          <>
            {(ratingLabel || verdict) && (
              /* Classificação legível nos dois temas (Theo,
                  2026-12-29 às 21:18: no escuro não dava pra ler).
                  Cor escura explícita sobre branco: ~17,9:1. */
              <p aria-hidden="true" className="absolute right-3.5 top-3.5 rounded-full bg-white px-3 py-1 text-[13px] font-bold text-[#1c1613] shadow-sm">
                {[ratingLabel ? `★ ${ratingLabel}` : null, verdict].filter(Boolean).join(" · ")}
              </p>
            )}
            <p aria-hidden="true" className="absolute bottom-3.5 left-4 right-4 line-clamp-2 font-display text-2xl leading-tight text-white drop-shadow-sm">
              {e.recommendation.name}
            </p>
          </>
        )}
    </>
  );
  return (
    <article className="overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-neutral/10">
      {highlightLabel ? (
        // Destaque não sai da retrospectiva (Theo, 2026-12-29 às
        // 21:08): clicar rola até onde ela está na cronologia; só
        // "Ver item" sai da página.
        <button
          type="button"
          aria-label={`${highlightLabel}: ${e.recommendation.name}. Ir até ela na cronologia`}
          onClick={() =>
            document
              .getElementById(`retro-exp-${e.id}`)
              ?.scrollIntoView({ behavior: "smooth", block: "center" })
          }
          className={photoClassName}
        >
          {photoContent}
        </button>
      ) : (
        <Link
          href={`/recomendacoes/${e.recommendation.id}`}
          aria-label={e.recommendation.name}
          className={photoClassName}
        >
          {photoContent}
        </Link>
      )}
      <div className="flex flex-col gap-3 p-4">
        {highlightLabel && (ratingLabel || verdict) && (
          /* Nota e veredito fora da imagem e fora de pílula, texto
              simples sobre a superfície: legível no claro e no
              escuro pelo token do tema (Theo, 2026-12-29). */
          <p className="text-sm font-semibold text-primary-accent">
            {[ratingLabel ? `★ ${ratingLabel}` : null, verdict].filter(Boolean).join(" · ")}
          </p>
        )}
        <div className="flex items-center gap-3">
          <AvatarPhoto url={e.author.avatarUrl} name={e.author.name} sizeClassName="h-10 w-10" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-text">{e.author.name} viveu isso</p>
            {(!hideDate || e.place) && (
              <p className="text-sm text-neutral">
                {!hideDate && <time dateTime={e.visitedAt}>{date}</time>}
                {e.place ? `${hideDate ? "" : " · "}${e.place.name}` : ""}
              </p>
            )}
          </div>
        </div>
        {e.comment && (
          <blockquote className="whitespace-pre-wrap border-l-2 border-primary-accent/50 pl-3 font-display text-[17px] leading-relaxed text-text">
            {e.comment}
          </blockquote>
        )}
        {highlightLabel && (
          <Link
            href={`/recomendacoes/${e.recommendation.id}`}
            className="inline-flex min-h-11 items-center self-start rounded-full border border-neutral/40 px-4 text-sm font-semibold text-primary-accent active:scale-[0.98]"
          >
            Ver item <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </article>
  );
}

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

  // Só três destaques (Theo, 2026-12-29 às 21:07): melhor
  // experiência, nunca mais voltar (pior) e mais visitada. De resto,
  // começa o ano mês a mês. Sem inventar: pior só se for outra
  // experiência que a melhor, mais visitada só com visita repetida.
  const highlights = useMemo(() => {
    const experiences = data?.experiences ?? [];
    if (experiences.length === 0) return [];
    const byRating = [...experiences].sort(
      (a, b) => Number(b.rating) - Number(a.rating) || +new Date(b.visitedAt) - +new Date(a.visitedAt),
    );
    const best = byRating[0];
    const worst = byRating[byRating.length - 1];
    const counts = new Map<string, number>();
    for (const e of experiences) {
      counts.set(e.recommendation.id, (counts.get(e.recommendation.id) ?? 0) + 1);
    }
    const mostVisitedId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const mostVisited =
      mostVisitedId && mostVisitedId[1] > 1
        ? [...experiences]
            .filter((e) => e.recommendation.id === mostVisitedId[0])
            .sort((a, b) => +new Date(b.visitedAt) - +new Date(a.visitedAt))[0]
        : null;
    return [
      { label: "Melhor experiência", experience: best },
      ...(worst.id !== best.id ? [{ label: "Nunca mais voltar", experience: worst }] : []),
      ...(mostVisited ? [{ label: "Mais visitada", experience: mostVisited }] : []),
    ];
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
      {error && data && (
        <div className="px-4"><StaleDataNotice onRetry={() => refetch()} /></div>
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
            <section aria-label="Destaques" className="flex flex-col gap-5">
              <ul className="grid gap-5 min-[560px]:grid-cols-3">
                {highlights.map(({ label, experience }) => (
                  <li key={label}>
                    <RetrospectiveExperienceCard experience={experience} highlightLabel={label} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {byMonth.map(([month, experiences]) => (
            // Mês bem separado, com respiro antes das experiências
            // (Theo, 2026-12-29 às 21:04: "mês você coloca mais
            // separado e aí depois deixa um pulinho").
            <section key={month} aria-labelledby={`retro-mes-${month}`} className="mt-6 flex flex-col gap-5 border-t border-neutral/15 pt-8">
              <div>
                <h2 id={`retro-mes-${month}`} className="font-display text-3xl capitalize text-text">
                  {MONTHS[month]}
                </h2>
                <p className="mt-1 text-sm text-neutral">
                  {experiences.length} {experiences.length === 1 ? "experiência" : "experiências"}
                </p>
                {/* Traço sob o mês discreto, sem ênfase (Theo, 2026-12-29 às 21:04). */}
                <div aria-hidden="true" className="mt-3 h-px w-10 bg-neutral/25" />
              </div>
              {/* Experiências do mês interligadas por linha do tempo
                  vertical, com a data dentro da bolinha na linha
                  (Theo, 2026-12-29 às 21:05: "Faz uma coisa que esteja
                  interligada" e "traz a data para a bolinha"). */}
              <ul className="relative flex flex-col gap-5 pl-[58px]">
                <span
                  aria-hidden="true"
                  className="absolute bottom-6 left-6 top-6 w-0.5 bg-gradient-to-b from-primary-accent to-primary-accent/20"
                />
                {experiences.map((e) => {
                  const visited = new Date(e.visitedAt);
                  const day = visited.getUTCDate();
                  const monthShort = MONTHS[visited.getUTCMonth()].slice(0, 3);
                  const fullDate = visited.toLocaleDateString("pt-BR", {
                    day: "numeric",
                    month: "long",
                    timeZone: "UTC",
                  });
                  return (
                    <li key={e.id} id={`retro-exp-${e.id}`} className="relative scroll-mt-24">
                      <time
                        dateTime={e.visitedAt}
                        aria-label={fullDate}
                        className="absolute -left-[58px] top-3 z-10 flex h-[50px] w-[50px] flex-col items-center justify-center rounded-full bg-primary text-white shadow-sm ring-4 ring-background"
                      >
                        <span aria-hidden="true" className="text-lg font-extrabold leading-none">
                          {day}
                        </span>
                        <span aria-hidden="true" className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] leading-none">
                          {monthShort}
                        </span>
                      </time>
                      <RetrospectiveExperienceCard experience={e} hideDate />
                    </li>
                  );
                })}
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
