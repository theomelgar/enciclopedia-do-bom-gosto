"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useRecommendations } from "@/hooks/use-recommendations";
import { useSuggestions } from "@/hooks/use-suggestions";
import { useCollections } from "@/hooks/use-collections";
import { ErrorState, StaleDataNotice } from "@/components/ErrorState";
import { RecommendationCard } from "@/components/RecommendationCard";
import { RecommendationCardsSkeleton, Skeleton } from "@/components/Skeleton";
import Link from "next/link";
import { Folder, ImageIcon, CheckCircle2, Bookmark, Tag, ArrowRight } from "lucide-react";
import { useRecommendationCategories } from "@/hooks/use-categories";
import { EmptyState } from "@/components/EmptyState";
import { openQuickAdd } from "@/lib/quick-add";
import { useRetrospective } from "@/hooks/use-retrospective";
import { seasonalEnabled, setSeasonalEnabled, seasonalGranularity } from "@/lib/seasonal";
import { onTabListKeyDown, tabId, tabPanelId } from "@/lib/tabs";

// Porta de entrada da retrospectiva: a mesma capa da tela, em miniatura.
// Componente à parte para os dados do ano só serem buscados quando ele aparece
// (dezembro). Sem contador, badge ou animação.
function RetrospectiveHomeBlock({ year }: { year: number }) {
  const { data } = useRetrospective(year);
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

  return (
    <section aria-labelledby="home-retrospectiva">
      <Link
        href="/retrospectiva"
        className="flex items-center justify-between gap-3 overflow-hidden rounded-3xl bg-[#7A2333] p-5 text-[#FAF6F1] shadow-md active:scale-[0.99]"
      >
        <span className="min-w-0">
          <span id="home-retrospectiva" className="block font-display">
            <span className="block text-base leading-snug">Retrospectiva: sua colheita de</span>
            <span className="block text-6xl font-bold leading-none tracking-tight text-[#E8B04B]">{year}</span>
          </span>
          <span className="mt-3 flex items-center gap-2 text-sm font-semibold">
            Ver meu ano <ArrowRight size={15} aria-hidden="true" />
          </span>
        </span>
        {covers.length > 0 && (
          <span aria-hidden="true" className="flex shrink-0 items-center pr-1">
            {covers.map((e, i) => (
              <span
                key={e.id}
                className={`block rounded-lg bg-[#FAF6F1] p-1 shadow-md ${["-rotate-6", "z-10 -ml-6 translate-y-2 rotate-3", "-ml-6 rotate-12"][i]}`}
              >
                <img src={e.recommendation.photos[0]?.url} alt="" className="h-20 w-14 rounded object-cover" />
              </span>
            ))}
          </span>
        )}
      </Link>
    </section>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [q, setQ] = useState("");

  // Sem seletor de ordenação na Home (decisão de Theo em 2026-12-29 às
  // 19:20: "faz mais sentido ficar esse filtro de ordenação na tela de
  // buscar do que na principal" — a tela principal é sugestão, não lista
  // para ordenar). Ordem padrão da API: recentes primeiro.
  // Home como sugestão com recomendações em duas abas (Theo, 2026-12-29
  // às 19:03 desenho, 19:55 forma: "sejam duas abas de recomendações" —
  // atualiza o desenho anterior de duas faixas): já foi, com veredito, e
  // quero ir, como convite calmo. Finito, sem feed infinito, badge ou
  // urgência; o resto mora na Busca.
  const [tab, setTab] = useState<"experienced" | "want">("experienced");
  const experienced = useRecommendations({ status: "EXPERIENCED", limit: 12 });
  const want = useRecommendations({ status: "WANT_TO_TRY", limit: 12 });
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } =
    tab === "experienced" ? experienced : want;
  const { data: suggestions, isLoading: suggestionsLoading } = useSuggestions();
  const { data: collections, isLoading: collectionsLoading } = useCollections();
  const { data: categories } = useRecommendationCategories("");
  
  // Sugestão sazonal (Theo, 2026-12-29 às 19:01 ideia; 19:57 deixou de
  // fora; 20:01 reverteu: "Tá pode botar então sazonalidade. Aí ela
  // ficaria onde?"): fica na Home, depois do Sugerido hoje — mesmo mês
  // em anos passados, nota boa, como convite. Liga/desliga guardado no
  // aparelho; desligada, some e só resta o controle para religar. Sem
  // notificação cobrando, sem badge.
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const [seasonalOn, setSeasonalOn] = useState(true);
  const [granularity, setGranularity] = useState<"month" | "day">("month");
  useEffect(() => {
    setSeasonalOn(seasonalEnabled());
    setGranularity(seasonalGranularity());
  }, []);
  function toggleSeasonal() {
    setSeasonalOn((v) => {
      setSeasonalEnabled(!v);
      return !v;
    });
  }
  const lastYear = useRetrospective(currentYear - 1);
  const twoYearsAgo = useRetrospective(currentYear - 2);
  const seasonal = useMemo(() => {
    const seen = new Set<string>();
    return [...(lastYear.data?.experiences ?? []), ...(twoYearsAgo.data?.experiences ?? [])]
      .filter((e) => {
        const d = new Date(e.visitedAt);
        const samePeriod =
          granularity === "day"
            ? d.getUTCMonth() === currentMonth && d.getUTCDate() === new Date().getDate()
            : d.getUTCMonth() === currentMonth;
        return samePeriod && Number(e.rating) >= 4;
      })
      .sort((a, b) => Number(b.rating) - Number(a.rating))
      .filter((e) => {
        if (seen.has(e.recommendation.id)) return false;
        seen.add(e.recommendation.id);
        return true;
      })
      .slice(0, 4);
  }, [lastYear.data, twoYearsAgo.data, currentMonth, granularity]);

  const [isPending, startTransition] = useTransition();
  const [navigatingId, setNavigatingId] = useState<string | null>(null);

  function goTo(id: string) {
    setNavigatingId(id);
    startTransition(() => router.push(`/recomendacoes/${id}`));
  }

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen p-4 flex flex-col gap-8">
      <header>
        {/* Título da tela visível no conteúdo (feedback de Theo em
            2026-12-29 às 19:12: com o topo fixo eterno, "não dá muita
            noção da onde que você está"). */}
        <h1 className="mb-3 font-display text-3xl text-text">Início</h1>
         <input
           aria-label="Buscar recomendações"
           enterKeyHint="search"
           type="search"
           value={q}
           onChange={(e) => setQ(e.target.value)}
           onKeyDown={(e) => {
             if (e.key === "Enter" && q.trim()) router.push(`/busca?q=${encodeURIComponent(q.trim())}`);
           }}
           placeholder="Buscar recomendações..."
          className="min-h-11 w-full rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-text placeholder:text-neutral shadow-sm"
         />
      </header>

      {/* Navegação por categoria (Theo, 2026-12-29): atalho da Home para a
          Busca já filtrada; sem chip "Todas", sem categoria é tudo. */}
      {(categories?.length ?? 0) > 0 && (
        <nav aria-label="Categorias" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {(categories ?? []).map((c) => (
            <Link key={c.id} href={`/busca?categoryId=${encodeURIComponent(c.id)}`} aria-label={`Ver categoria ${c.name}`} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-neutral/75 bg-surface px-4 text-sm text-text active:scale-[0.98]">
              <Tag aria-hidden="true" size={14} /> {c.name}
            </Link>
          ))}
        </nav>
      )}

      {/* Retrospectiva na Home só em dezembro, primeiro bloco antes da
          sugestão do dia (Theo, 2026-12-29 às 20:04: "A retrospectiva
          não é para ficar largada também lá dentro do perfil. Perfil é
          uma área que a pessoa acessa as configurações que ela precisa
          acessar." — retrospectiva "Na home" "Aparecendo apenas em
          dezembro", "como primeira opção antes de sugestão do dia."). */}
      {currentMonth === 11 && <RetrospectiveHomeBlock year={currentYear} />}

      {/* Sugerido do dia — peça de destaque, único item determinístico (INV-010) */}
      {suggestionsLoading && (<div role="status" aria-label="Carregando sugestão do dia"><Skeleton className="h-40 w-full rounded-2xl" /></div>)}
      {!suggestionsLoading && suggestions && suggestions.length > 0 && (
        <section>
          <h2 className="font-display text-lg text-text mb-2">
            Sugerido hoje
          </h2>
          {suggestions.map((s) => {
            const photo = s.photos[0]?.url;
            return (
              <button
                key={s.id}
                onClick={() => goTo(s.id)}
                disabled={isPending}
                className="w-full text-left block rounded-xl shadow-md relative overflow-hidden active:scale-[0.98] transition-transform disabled:opacity-70 h-40"
              >
                {photo ? (
                  <>
                    <img src={photo} alt={`Foto de ${s.name}`} className="absolute inset-0 h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/60 to-transparent" />
                  </>
                ) : (
                  <div className="absolute inset-0 bg-primary" />
                )}
                <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                  {!photo && <ImageIcon aria-hidden="true" size={32} strokeWidth={1.25} className="mb-1 block text-white/85" />}
                  <p className="font-display text-xl">{s.name}</p>
                </div>
                {navigatingId === s.id && isPending && (
                  <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/60">
                    <span className="h-6 w-6 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                  </span>
                )}
              </button>
            );
          })}
        </section>
      )}

      {(seasonal.length > 0 || !seasonalOn) && (
        <section aria-labelledby="home-sazonal">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 id="home-sazonal" className="font-display text-lg text-text">
              Nesta época
            </h2>
            <button
              type="button"
              aria-pressed={seasonalOn}
              onClick={toggleSeasonal}
              className="min-h-11 rounded-full px-3 text-sm font-medium text-primary-accent"
            >
              {seasonalOn ? "Desligar" : "Ligar sugestões da época"}
            </button>
          </div>
          {seasonalOn && seasonal.length > 0 && (
            <>
              <p className="mb-3 text-sm text-neutral">
                {granularity === "day" ? "Você viveu bem neste dia em anos passados. Vale repetir?" : "Você viveu bem neste mês em anos passados. Vale repetir?"}
              </p>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {seasonal.map((e) => (
                  <li key={e.id}>
                    <RecommendationCard
                      recommendation={e.recommendation}
                      onClick={() => goTo(e.recommendation.id)}
                      disabled={isPending}
                      navigating={navigatingId === e.recommendation.id && isPending}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-lg text-text">Coleções</h2>
          <Link href="/colecoes" className="flex min-h-11 items-center text-sm text-primary-accent">Ver todas <span aria-hidden="true">→</span></Link>
        </div>
        {collectionsLoading && (
          <div role="status" aria-label="Carregando coleções" className="flex gap-3 overflow-hidden">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-20 shrink-0 rounded-xl" />)}
          </div>
        )}
        {!collectionsLoading && (
        <ul aria-label="Coleções" className="flex gap-3 overflow-x-auto pb-1 -mx-4 px-4">
          {collections?.items.slice(0, 8).map((c) => (
            <li key={c.id} className="shrink-0">
            <Link
              key={c.id}
              href={`/colecao/${c.id}`}
              className="relative shrink-0 w-20 h-20 rounded-xl overflow-hidden shadow-sm bg-primary flex items-end"
            >
              {c.coverUrl ? (
                <img src={c.coverUrl} alt={`Foto de capa da coleção ${c.name}`} className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-white/85">
                  <Folder size={28} strokeWidth={1.25} />
                </span>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <span className="relative z-10 p-1.5 text-[11px] leading-tight text-white truncate w-full">
                {c.name}
              </span>
            </Link>
            </li>
          ))}
          <li className="shrink-0">
          <Link
            href="/colecoes"
            className="shrink-0 w-20 h-20 rounded-xl border border-dashed border-neutral/75 flex flex-col items-center justify-center text-neutral text-xs gap-1"
          >
            <span aria-hidden="true" className="text-lg">→</span>
            Ver todas
          </Link>
          </li>
        </ul>
        )}
      </section>

      <section>
        <h2 className="font-display text-lg text-text mb-2">Recomendações</h2>
        <div
          className="mb-3 flex gap-2"
          role="tablist"
          aria-label="Recomendações por estado"
          onKeyDown={(e) => onTabListKeyDown(e, ["experienced", "want"] as const, setTab)}
        >
          {([
            ["experienced", "Já foi", CheckCircle2],
            ["want", "Quero ir", Bookmark],
          ] as const).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              role="tab"
              id={tabId("home", value)}
              aria-selected={tab === value}
              aria-controls={tabPanelId("home", value)}
              tabIndex={tab === value ? 0 : -1}
              onClick={() => setTab(value)}
              className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border px-3 text-sm active:scale-[0.98] ${
                tab === value
                  ? "border-primary bg-primary font-semibold text-white"
                  : "border-neutral/75 bg-surface text-text"
              }`}
            >
              <Icon size={16} aria-hidden="true" strokeWidth={tab === value ? 2.25 : 1.75} />
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={tabPanelId("home", tab)} aria-labelledby={tabId("home", tab)} tabIndex={0}>
        {/* Skeleton só no carregamento frio; refetch mantém os cards. */}
        {isLoading && !data && <RecommendationCardsSkeleton />}
        {error && !data && (
          <ErrorState
            message="Não deu pra carregar suas recomendações. Confira sua conexão e tente de novo."
            onRetry={() => refetch()}
          />
        )}
        {error && data && <StaleDataNotice onRetry={() => refetch()} />}
        {!isLoading && data && data.items.length === 0 && (
          <EmptyState
            message={
              tab === "experienced"
                ? "Nada experimentado ainda. O primeiro veredito nasce de uma experiência."
                : "Nada na lista de quero ir. Cadastre algo que você quer experimentar."
            }
            actionLabel="Criar recomendação"
            onAction={() => openQuickAdd()}
          />
        )}
        <ul
          aria-busy={isFetching}
          className={`grid grid-cols-2 gap-3 sm:grid-cols-3 transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}
        >
          {data?.items.map((rec) => (
            <li key={rec.id}>
              <RecommendationCard
                recommendation={rec}
                onClick={() => goTo(rec.id)}
                disabled={isPending}
                navigating={navigatingId === rec.id && isPending}
              />
            </li>
          ))}
        </ul>
        {data && data.items.length > 0 && (
          <Link href="/busca" className="mt-3 flex min-h-11 items-center justify-center text-sm font-medium text-primary-accent">
            Ver tudo na Busca <span aria-hidden="true">→</span>
          </Link>
        )}
        </div>
      </section>

    </main>
  );
}
