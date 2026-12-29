"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { MapPin, Clock, Star, Users } from "lucide-react";
import { useEffect, useRef, useState, Suspense } from "react";
import { useInfiniteRecommendations, SEARCH_PAGE_SIZE } from "@/hooks/use-recommendations";
import { ErrorState } from "@/components/ErrorState";
import { RecommendationCard } from "@/components/RecommendationCard";
import { RecommendationCardsSkeleton, RowsSkeleton, Skeleton } from "@/components/Skeleton";
import { useInfinitePlaces, type PlaceListItem } from "@/hooks/use-places";
import { useRecommendationCategories } from "@/hooks/use-categories";

function groupPlacesByLocation(places: PlaceListItem[]) {
  const groups = new Map<string, PlaceListItem[]>();
  for (const place of places) {
    const label =
      [place.neighborhood, place.city && place.state ? `${place.city}/${place.state}` : place.city]
        .filter(Boolean)
        .join(" · ") || "Sem localização cadastrada";
    groups.set(label, [...(groups.get(label) ?? []), place]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) =>
      a === "Sem localização cadastrada" ? 1 : b === "Sem localização cadastrada" ? -1 : a.localeCompare(b, "pt-BR"),
    )
    .map(([label, groupPlaces]) => ({ label, places: groupPlaces }));
}


// Rolagem contínua em lotes de 30 (decisão de Theo em 2026-12-29 às 19:17):
// sem termo/filtro, a busca mostra tudo que existe, grade de 2 colunas,
// carregando o próximo lote ao chegar perto do fim, sem paginação
// numerada. Descoberta finita da própria base, com fim perceptível — não
// feed de retenção. O botão "Mostrar mais" é o caminho de teclado/leitor
// de tela e de quem prefere tocar; o anúncio por role="status" diz o que
// está acontecendo sem roubar o foco.
function LoadMore({
  label,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  shownCount,
}: {
  label: string;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  shownCount: number;
}) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) fetchNextPage();
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (shownCount === 0) return null;
  if (!hasNextPage) {
    return (
      <p role="status" className="py-2 text-center text-sm text-neutral">
        Você viu tudo: {shownCount} {label}. Fim da lista.
      </p>
    );
  }
  return (
    <div ref={sentinelRef} className="flex flex-col items-center gap-1 py-2">
      <button
        type="button"
        onClick={() => fetchNextPage()}
        disabled={isFetchingNextPage}
        className="flex min-h-11 items-center rounded-full border border-neutral/75 bg-surface px-5 text-sm text-text active:scale-[0.98] disabled:opacity-60"
      >
        {isFetchingNextPage ? "Carregando…" : `Mostrar mais ${label}`}
      </button>
      <p role="status" className="text-sm text-neutral">
        {isFetchingNextPage
          ? `Carregando mais ${label}…`
          : `${shownCount} ${label} até aqui — continue rolando para ver o resto.`}
      </p>
    </div>
  );
}

function BuscaContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const collectionId = searchParams.get("collectionId") ?? undefined;
  const [categoryId, setCategoryId] = useState<string | undefined>(
    searchParams.get("categoryId") ?? undefined,
  );
  const { data: categories, isLoading: categoriesLoading } = useRecommendationCategories("");
  const [q, setQ] = useState(searchParams.get("q") ?? "");

  // Ordenação mora na Busca, não na Home (decisão de Theo em 2026-12-29
  // às 19:20). Três opções: Recentes, Melhores avaliados e Mais
  // experimentados (contagem de Experience; a API já ordenava assim).
  const [sort, setSort] = useState<"recent" | "rating_desc" | "experiences_desc">("recent");
  const recQuery = useInfiniteRecommendations({ q, collectionId, categoryId, sort, limit: SEARCH_PAGE_SIZE });
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = recQuery;
  const recItems = data?.pages.flatMap((page) => page.items) ?? [];
  // Locais na busca (decisão de Theo, 2026-12-29): Recommendation continua
  // sendo a raiz; Place aparece como resultado próprio, distinguido, e
  // agrupado por localização para dar para "ver por localização".
  const [mode, setMode] = useState<"all" | "recommendations" | "places">("all");
  const placesQuery = useInfinitePlaces(q);
  const places = placesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const showRecommendations = mode !== "places";
  const showPlaces = mode !== "recommendations";
  const placeGroups = groupPlacesByLocation(places);
  const totalResults =
    (showRecommendations ? recItems.length : 0) + (showPlaces ? places.length : 0);

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen p-4 flex flex-col gap-4">
      {/* Título da tela visível no conteúdo (feedback de Theo em
          2026-12-29 às 19:12: orientação de onde a pessoa está). */}
      <h1 className="font-display text-xl text-text">Buscar</h1>
      <header className="flex items-center gap-2">
        <button type="button" aria-label="Voltar" onClick={() => router.back()} className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-2xl"><span aria-hidden="true">←</span></button>
        <input
          aria-label="Buscar recomendações e locais"
          enterKeyHint="search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar recomendações e locais..."
          className="min-h-11 flex-1 rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-text placeholder:text-neutral"
          autoFocus
        />
      </header>
      <div className="flex gap-2" role="group" aria-label="Tipo de resultado">
        {([
          ["all", "Tudo"],
          ["recommendations", "Recomendações"],
          ["places", "Locais"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={`min-h-11 rounded-full border px-4 text-sm active:scale-[0.98] ${
              mode === value
                ? "bg-primary text-white border-primary"
                : "bg-surface text-text border-neutral/75"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {/* Ordenação em três pílulas com ícone lucide + texto (forma definida
          por Theo em 2026-12-29 às 19:20; ele ponderou "pode ser abas
          talvez, não sei" — experimento em pílulas na linguagem visual dos
          chips de coleção, referência dele, para clicar rápido e julgar no
          teste). Ícone sempre com label (Jakob), alvo de 44px, ativo
          inequívoco além da cor (aria-pressed + semibold + ícone mais
          grosso), sem skeleton: controle fixo. Só aparece quando há
          recomendações na tela; locais seguem por localização. */}
      {showRecommendations && (
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1" role="group" aria-label="Ordenar recomendações">
          {([
            { value: "recent", label: "Recentes", icon: Clock },
            { value: "rating_desc", label: "Melhores avaliados", icon: Star },
            { value: "experiences_desc", label: "Mais experimentados", icon: Users },
          ] as const).map(({ value, label, icon: Icon }) => {
            const active = sort === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setSort(value)}
                className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm active:scale-[0.98] ${
                  active
                    ? "bg-primary font-semibold text-white"
                    : "border border-neutral/75 bg-surface text-text"
                }`}
              >
                <Icon size={16} strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      )}
        {/* Filtro fixo renderiza imediatamente, sem skeleton (bug apontado
            por Theo em 2026-12-29 às 19:18: os botões de filtro mostravam
            skeleton, mas são fixos, já se sabe o que vão ser). O chip
            "Todas" já existe antes das categorias chegarem; elas só
            acrescentam chips à direita, sem empurrar os resultados.
            Skeleton é só do conteúdo/resultados — mesma regra de loading
            granular: carregar só o conteúdo, não o filtro. */}
        {showRecommendations && (
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1" aria-busy={categoriesLoading}>
          <button
            type="button"
            aria-pressed={categoryId === undefined}
            onClick={() => setCategoryId(undefined)}
            className={`shrink-0 min-h-11 flex items-center rounded-full px-4 text-sm border active:scale-[0.98] ${
              categoryId === undefined
                ? "bg-primary text-white border-primary"
                : "bg-surface text-text border-neutral/75"
            }`}
          >
            Todas
          </button>
          {(categories ?? []).map((c) => {
            const active = categoryId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCategoryId(active ? undefined : c.id)}
                className={`shrink-0 min-h-11 flex items-center rounded-full px-4 text-sm border active:scale-[0.98] ${
                  active
                    ? "bg-primary text-white border-primary"
                    : "bg-surface text-text border-neutral/75"
                }`}
              >
                {c.icon ? <span aria-hidden="true">{c.icon} </span> : null}{c.name}
              </button>
            );
          })}
        </div>
      )}
      {/* Só os resultados carregam: skeleton apenas no frio; ao digitar ou
          trocar o filtro, os resultados anteriores ficam (levemente
          esmaecidos) até os novos chegarem. */}
      <p role="status" className="sr-only">
        {!isFetching && !placesQuery.isFetching && (data || placesQuery.data)
          ? totalResults === 0
            ? "Nada encontrado."
            : `${totalResults} ${totalResults === 1 ? "resultado encontrado" : "resultados encontrados"}.`
          : ""}
      </p>

      {showRecommendations && (
        <section aria-labelledby="busca-recomendacoes" className="flex flex-col gap-3">
          <h2 id="busca-recomendacoes" className="font-display text-base text-text">
            Recomendações
          </h2>
          {isLoading && !data && <RecommendationCardsSkeleton />}
          {error && !data && (
            <ErrorState
              message="A busca não respondeu agora. Confira sua conexão e tente de novo."
              onRetry={() => refetch()}
            />
          )}
          {!isFetching && recItems.length === 0 && (
            <p className="text-neutral text-sm">Nenhuma recomendação encontrada.</p>
          )}
          <ul
            aria-busy={isFetching}
            className={`grid grid-cols-2 gap-3 sm:grid-cols-3 transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}
          >
            {recItems.map((rec) => (
              <li key={rec.id}>
                <RecommendationCard recommendation={rec} href={`/recomendacoes/${rec.id}`} />
              </li>
            ))}
          </ul>
          <LoadMore
            label="recomendações"
            hasNextPage={!!recQuery.hasNextPage}
            isFetchingNextPage={recQuery.isFetchingNextPage}
            fetchNextPage={() => recQuery.fetchNextPage()}
            shownCount={recItems.length}
          />
        </section>
      )}

      {showPlaces && (
        <section aria-labelledby="busca-locais" className="flex flex-col gap-3">
          <h2 id="busca-locais" className="font-display text-base text-text">
            Locais
          </h2>
          {placesQuery.isLoading && !placesQuery.data && (
            <RowsSkeleton count={3} label="Carregando locais" />
          )}
          {placesQuery.error && !placesQuery.data && (
            <ErrorState
              message="Não deu para carregar os locais agora. Confira sua conexão e tente de novo."
              onRetry={() => placesQuery.refetch()}
            />
          )}
          {!placesQuery.isFetching && placesQuery.data && places.length === 0 && (
            <p className="text-neutral text-sm">Nenhum local encontrado.</p>
          )}
          <div aria-busy={placesQuery.isFetching} className="flex flex-col gap-4">
            {placeGroups.map((group) => (
              <section key={group.label} aria-label={`Locais em ${group.label}`} className="flex flex-col gap-2">
                <h3 className="text-sm font-medium text-neutral">{group.label}</h3>
                <ul className="flex flex-col gap-2">
                  {group.places.map((place) => {
                    const count = place._count.recommendations;
                    const location = [place.address, place.neighborhood, place.city && place.state ? `${place.city}/${place.state}` : place.city]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <li key={place.id}>
                        <Link
                          href={`/locais/${place.id}`}
                          aria-label={`Local ${place.name}${location ? `, ${location}` : ""}, ${count === 0 ? "nenhuma recomendação vinculada" : `${count} ${count === 1 ? "recomendação" : "recomendações"}`}`}
                          className="flex min-h-11 items-center gap-3 rounded-xl border border-neutral/20 bg-surface px-4 py-3 active:scale-[0.99]"
                        >
                          <MapPin size={18} aria-hidden="true" className="shrink-0 text-primary-accent" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-text">{place.name}</span>
                            {location && <span className="block truncate text-sm text-neutral">{location}</span>}
                          </span>
                          <span className="shrink-0 text-sm text-neutral">
                            {count === 0 ? "sem itens" : `${count} ${count === 1 ? "item" : "itens"}`}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          <LoadMore
            label="locais"
            hasNextPage={!!placesQuery.hasNextPage}
            isFetchingNextPage={placesQuery.isFetchingNextPage}
            fetchNextPage={() => placesQuery.fetchNextPage()}
            shownCount={places.length}
          />
        </section>
      )}
    </main>
  );
}

export default function BuscaPage() {
  return (
    <Suspense
      fallback={
        // Chrome fixo da busca já nasce pronto (título, campo e filtros
        // Tudo/Recomendações/Locais são conhecidos); skeleton só nos
        // resultados. Feedback de Theo em 2026-12-29 às 19:18.
        <main id="conteudo" tabIndex={-1} className="min-h-screen p-4 flex flex-col gap-4">
          <h1 className="font-display text-xl text-text">Buscar</h1>
          <input
            aria-label="Buscar recomendações e locais"
            type="search"
            placeholder="Buscar recomendações e locais..."
            disabled
            className="min-h-11 w-full rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-text placeholder:text-neutral"
          />
          <div className="flex gap-2" role="group" aria-label="Tipo de resultado">
            {["Tudo", "Recomendações", "Locais"].map((label, i) => (
              <button
                key={label}
                type="button"
                disabled
                aria-pressed={i === 0}
                className={`min-h-11 rounded-full border px-4 text-sm ${
                  i === 0 ? "bg-primary text-white border-primary" : "bg-surface text-text border-neutral/75"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <RecommendationCardsSkeleton />
        </main>
      }
    >
      <BuscaContent />
    </Suspense>
  );
}