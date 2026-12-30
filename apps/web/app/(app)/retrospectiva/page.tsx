"use client";

// Retrospectiva pessoal (Theo, 2026-12-29): só os dados do próprio Space.
// Sem comparação social, sem compartilhamento, sem mecânica de retenção.
// Inspiração no Spotify Wrapped: capítulos de cor cheia, tipografia grande,
// uma ideia por bloco. Sem stories nem avanço automático: a pessoa rola.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ImageIcon, Star } from "lucide-react";
import { useRetrospective, type RetrospectiveExperience } from "@/hooks/use-retrospective";
import { AvatarPhoto } from "@/components/AvatarPhoto";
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

// Cores de capítulo: fixas, com texto fixo, para o contraste valer nos dois temas.
const TONE = {
  wheat: "bg-[#E8B04B] text-[#2B2320]",
  grape: "bg-[#3B1220] text-[#FAF6F1] ring-1 ring-white/10",
  wine: "bg-[#7A2333] text-[#FAF6F1]",
  olive: "bg-[#3F5D45] text-[#FAF6F1]",
};

const formatDecimal = (n: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const formatDay = (iso: string | Date) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" });

function scrollToId(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  target.focus({ preventScroll: true });
}

function Photo({ experience: e, className }: { experience: RetrospectiveExperience; className: string }) {
  const url = e.recommendation.photos[0]?.url;
  return url ? (
    <img src={url} alt={`Foto de ${e.recommendation.name}`} loading="lazy" decoding="async" className={`w-full object-cover ${className}`} />
  ) : (
    <div className={`flex w-full items-center justify-center bg-primary/15 ${className}`}>
      <ImageIcon aria-hidden="true" size={48} strokeWidth={1.25} className="text-primary-accent" />
    </div>
  );
}

// Nota e veredito sempre fora da imagem e sem pílula (Theo, 2026-12-29).
function Facts({ experience: e }: { experience: RetrospectiveExperience }) {
  const rating = Number(e.rating);
  const verdict = e.recommendation.verdict ? VERDICT_LABEL[e.recommendation.verdict] : null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm font-semibold">
      {Number.isFinite(rating) && (
        <span className="inline-flex items-center gap-1">
          <Star size={15} aria-hidden="true" fill="currentColor" />
          <span className="sr-only">Nota </span>
          {formatDecimal(rating)}
        </span>
      )}
      {verdict && <span>{verdict}</span>}
    </p>
  );
}

// Quem viveu + comentário inteiro, como uma peça só. Nunca cortar o comentário.
function Memory({ experience: e, showDate }: { experience: RetrospectiveExperience; showDate?: boolean }) {
  const details = [showDate ? formatDay(e.visitedAt) : null, e.place?.name].filter(Boolean).join(", ");
  return (
    <>
      <div className="flex items-center gap-3">
        <AvatarPhoto url={e.author.avatarUrl} name={e.author.name} sizeClassName="h-10 w-10" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{e.author.name} viveu isso</p>
          {details && <p className="text-sm">{details}</p>}
        </div>
      </div>
      {e.comment && (
        <blockquote className="whitespace-pre-wrap break-words border-l-2 border-current pl-3 font-display text-lg leading-relaxed">
          {e.comment}
        </blockquote>
      )}
    </>
  );
}

export default function RetrospectivaPage() {
  const router = useRouter();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const { data, isLoading, error, refetch } = useRetrospective(year);

  const byMonth = useMemo(() => {
    const groups = new Map<number, RetrospectiveExperience[]>();
    const ordered = [...(data?.experiences ?? [])].sort((a, b) => +new Date(a.visitedAt) - +new Date(b.visitedAt));
    for (const e of ordered) {
      const month = new Date(e.visitedAt).getUTCMonth();
      groups.set(month, [...(groups.get(month) ?? []), e]);
    }
    return groups;
  }, [data]);

  // Até três destaques. "Nunca mais voltar" só com nota até 2: uma
  // experiência boa não vira a "pior" só por ser a menor do ano.
  const highlights = useMemo(() => {
    const experiences = data?.experiences ?? [];
    if (experiences.length === 0) return [];
    const byRating = [...experiences].sort(
      (a, b) => Number(b.rating) - Number(a.rating) || +new Date(b.visitedAt) - +new Date(a.visitedAt),
    );
    const best = byRating[0];
    const worst = byRating[byRating.length - 1];
    const counts = new Map<string, number>();
    for (const e of experiences) counts.set(e.recommendation.id, (counts.get(e.recommendation.id) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const repeated =
      top[1] > 1
        ? [...experiences]
            .filter((e) => e.recommendation.id === top[0])
            .sort((a, b) => +new Date(b.visitedAt) - +new Date(a.visitedAt))[0]
        : null;
    return [
      { label: "Melhor experiência", tone: TONE.wheat, experience: best, note: null },
      ...(worst.id !== best.id && Number(worst.rating) <= 2
        ? [{ label: "Nunca mais voltar", tone: TONE.grape, experience: worst, note: null }]
        : []),
      ...(repeated
        ? [{ label: "Mais visitada", tone: TONE.wine, experience: repeated, note: `${top[1]} vezes no ano` }]
        : []),
    ];
  }, [data]);

  const places = useMemo(
    () => [...new Set((data?.experiences ?? []).flatMap((e) => (e.place?.name ? [e.place.name] : [])))],
    [data],
  );

  // Capa: até três lembranças com foto, das mais bem avaliadas.
  const covers = useMemo(() => {
    const seen = new Set<string>();
    return [...(data?.experiences ?? [])]
      .sort((a, b) => Number(b.rating) - Number(a.rating))
      .filter((e) => {
        if (!e.recommendation.photos[0]?.url || seen.has(e.recommendation.id)) return false;
        seen.add(e.recommendation.id);
        return true;
      })
      .slice(0, 3);
  }, [data]);

  const hasYear = !!data && data.totals.experiences > 0;

  return (
    <main id="conteudo" tabIndex={-1} className="flex min-h-screen flex-col gap-8 p-4 md:mx-auto md:max-w-2xl">
      <header className={`-mx-4 -mt-4 overflow-hidden px-4 pb-8 pt-3 md:mx-0 md:mt-0 md:rounded-3xl ${TONE.wine}`}>
        <div className="flex items-center justify-between gap-3">
          <button type="button" aria-label="Voltar" onClick={() => router.back()} className="inline-flex h-11 w-11 items-center justify-center">
            <ArrowLeft aria-hidden="true" size={22} />
          </button>
          <div className="flex gap-1" role="group" aria-label="Ano da retrospectiva">
            {[currentYear - 1, currentYear].map((y) => (
              <button
                key={y}
                type="button"
                aria-pressed={year === y}
                onClick={() => setYear(y)}
                className={`min-h-11 rounded-full px-4 text-sm font-semibold active:scale-[0.98] ${
                  year === y ? "bg-[#FAF6F1] text-[#2B2320]" : "border border-white/60"
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
        <h1 className="mt-6 font-display">
          <span className="block text-3xl leading-tight">Retrospectiva: sua colheita de</span>
          <span className="block text-[104px] font-bold leading-none tracking-tight text-[#E8B04B]">{year}</span>
        </h1>
        {covers.length > 0 && (
          <div className="mt-6 flex justify-center px-2">
            {covers.map((e, i) => (
              <div key={e.id} className={`w-1/3 rounded-xl bg-[#FAF6F1] p-1.5 shadow-md ${["-rotate-6", "z-10 -mx-2 translate-y-3 rotate-2", "rotate-6"][i]}`}>
                <Photo experience={e} className="aspect-[3/4] rounded-lg" />
              </div>
            ))}
          </div>
        )}
      </header>

      {isLoading && (
        <div role="status" aria-label="Carregando retrospectiva" className="flex flex-col gap-4">
          <Skeleton className="h-48 w-full rounded-3xl" />
          <RecommendationCardsSkeleton />
        </div>
      )}
      {error && !data && (
        <ErrorState message="Não deu pra carregar a retrospectiva agora. Confira sua conexão e tente de novo." onRetry={() => refetch()} />
      )}
      {error && data && <StaleDataNotice onRetry={() => refetch()} />}
      {data && data.totals.experiences === 0 && (
        <EmptyState
          message={`Nenhuma experiência registrada em ${year} ainda. A retrospectiva nasce das datas das experiências.`}
          actionLabel="Criar recomendação"
          onAction={() => openQuickAdd()}
        />
      )}

      {hasYear && (
        <>
          <section aria-label="O ano em números" className={`rounded-3xl p-6 ${TONE.olive}`}>
            <p className="font-display">
              <span className="block text-8xl font-bold leading-none">{data.totals.experiences}</span>
              <span className="mt-1 block text-2xl">
                {data.totals.experiences === 1 ? "experiência vivida" : "experiências vividas"}
              </span>
            </p>
            <dl className="mt-6 flex flex-col divide-y divide-white/25">
              {[
                [data.totals.recommendations, data.totals.recommendations === 1 ? "item experimentado" : "itens experimentados"],
                [data.totals.places, data.totals.places === 1 ? "lugar" : "lugares"],
                [data.totals.averageRating != null ? formatDecimal(data.totals.averageRating) : "—", "de nota média, em 5"],
              ].map(([value, label]) => (
                <div key={label} className="flex flex-row-reverse items-baseline justify-end gap-3 py-3">
                  <dt className="text-base">{label}</dt>
                  <dd className="min-w-16 font-display text-4xl">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="retro-destaques" className="flex flex-col gap-4">
            <h2 id="retro-destaques" className="font-display text-2xl text-text">O que ficou marcado</h2>
            {highlights.map(({ label, tone, experience: e, note }) => (
              <article key={label} className={`relative overflow-hidden rounded-3xl ${tone}`}>
                {/* Tocar no destaque rola até a cronologia; só "Ver item" sai da página. */}
                <button
                  type="button"
                  aria-label={`${label}: ${e.recommendation.name}. Ir até ela na cronologia`}
                  onClick={() => scrollToId(`retro-exp-${e.id}`)}
                  className="absolute inset-0 z-10 rounded-3xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-current"
                />
                <Photo experience={e} className="h-56" />
                <div className="flex flex-col gap-3 p-5">
                  <div>
                    <h3 className="text-base font-semibold">{label}</h3>
                    <p className="mt-1 break-words font-display text-3xl font-bold leading-tight">{e.recommendation.name}</p>
                    {note && <p className="mt-1 text-sm">{note}</p>}
                  </div>
                  <Facts experience={e} />
                  <Memory experience={e} showDate />
                  <Link
                    href={`/recomendacoes/${e.recommendation.id}`}
                    className="relative z-20 inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-current px-4 text-sm font-semibold active:scale-[0.98]"
                  >
                    Ver item <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </section>

          {places.length > 0 && (
            <section aria-labelledby="retro-lugares">
              <h2 id="retro-lugares" className="font-display text-2xl text-text">Por onde você passou</h2>
              <p className="mt-3 font-display text-xl leading-relaxed text-primary-accent">
                {new Intl.ListFormat("pt-BR").format(places)}.
              </p>
            </section>
          )}

          <nav aria-label="Meses do ano">
            <h2 className="font-display text-2xl text-text">Mês a mês</h2>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
              {MONTHS.map((name, month) => {
                const count = byMonth.get(month)?.length ?? 0;
                return (
                  <button
                    key={name}
                    type="button"
                    disabled={count === 0}
                    aria-label={`${name}, ${count} ${count === 1 ? "experiência" : "experiências"}`}
                    onClick={() => scrollToId(`retro-mes-${month}`)}
                    className={`flex min-h-14 flex-col items-center justify-center rounded-xl text-sm active:scale-[0.98] ${
                      count > 0 ? "bg-primary text-white" : "border border-neutral/25 text-neutral"
                    }`}
                  >
                    <span className="font-semibold">{name.slice(0, 3)}</span>
                    {count > 0 && <span className="text-xs">{count}</span>}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Um único fio atravessa o ano: meses separados, mas interligados. */}
          <div className="relative flex flex-col gap-12">
            <span aria-hidden="true" className="absolute bottom-0 left-6 top-3 w-0.5 bg-primary-accent/40" />
            {[...byMonth.entries()].map(([month, experiences]) => (
              <section key={month} id={`retro-mes-${month}`} tabIndex={-1} aria-labelledby={`retro-mes-titulo-${month}`} className="scroll-mt-4">
                <div className="relative pl-[62px]">
                  <span aria-hidden="true" className="absolute left-[17px] top-2.5 h-4 w-4 rounded-full bg-primary-accent ring-4 ring-background" />
                  <h3 id={`retro-mes-titulo-${month}`} className="font-display text-3xl capitalize text-text">{MONTHS[month]}</h3>
                  <p className="text-sm text-neutral">
                    {experiences.length} {experiences.length === 1 ? "experiência" : "experiências"}
                  </p>
                </div>
                <ul className="mt-5 flex flex-col gap-5 pl-[62px]">
                  {experiences.map((e) => (
                    <li key={e.id} id={`retro-exp-${e.id}`} tabIndex={-1} className="group relative scroll-mt-4 focus:outline-none">
                      <time
                        dateTime={new Date(e.visitedAt).toISOString()}
                        aria-label={formatDay(e.visitedAt)}
                        className="absolute -left-[62px] top-3 flex h-[50px] w-[50px] items-center justify-center rounded-full bg-primary text-lg font-bold text-white ring-4 ring-background"
                      >
                        <span aria-hidden="true">{new Date(e.visitedAt).getUTCDate()}</span>
                      </time>
                      <article className="overflow-hidden rounded-3xl bg-surface text-text ring-1 ring-neutral/10 group-focus:ring-2 group-focus:ring-primary-accent">
                        <Link href={`/recomendacoes/${e.recommendation.id}`} aria-label={e.recommendation.name} className="block">
                          <Photo experience={e} className="h-44" />
                        </Link>
                        <div className="flex flex-col gap-3 p-4">
                          <h4 className="break-words font-display text-2xl leading-tight">{e.recommendation.name}</h4>
                          <Facts experience={e} />
                          <Memory experience={e} />
                        </div>
                      </article>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}

      {data && data.wantPending.length > 0 && (
        <section aria-labelledby="retro-quero-ir" className="rounded-3xl bg-surface p-4">
          <h2 id="retro-quero-ir" className="font-display text-2xl text-text">Ainda quero ir</h2>
          <p className="mt-1 text-sm text-neutral">Ficou para depois, sem cobrança: quando der, eles estão aqui.</p>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {data.wantPending.map((rec) => (
              <li key={rec.id}>
                <RecommendationCard recommendation={rec} href={`/recomendacoes/${rec.id}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link href="/busca" className="flex min-h-11 items-center justify-center gap-2 text-sm font-medium text-primary-accent">
        Ver tudo na Busca <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </main>
  );
}
