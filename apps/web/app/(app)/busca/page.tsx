"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { MapPin, Clock, Star, StarOff, Users, User, Tag } from "lucide-react";
import { useEffect, useRef, useState, Suspense } from "react";
import { useInfiniteRecommendations, SEARCH_PAGE_SIZE } from "@/hooks/use-recommendations";
import { ErrorState, StaleDataNotice } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { openQuickAdd } from "@/lib/quick-add";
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
  // A URL é a fonte de verdade de q, mode, sort e categoryId (Theo,
  // 2026-12-30): filtrar, abrir um item e voltar restaura a busca como
  // estava. Valores lidos são validados, padrões são omitidos da URL e
  // collectionId é preservado. O texto digitado fica em estado local e
  // só sincroniza de volta quando a URL muda por fora (voltar/avançar),
  // para o campo nunca travar nem perder letras ao digitar.
  const categoryId = searchParams.get("categoryId")?.trim() || undefined;
  const { data: categories, isLoading: categoriesLoading } = useRecommendationCategories("");
  const qParam = searchParams.get("q") ?? "";
  const [q, setQ] = useState(qParam);
  const lastUrlQ = useRef(qParam);
  useEffect(() => {
    if (qParam !== lastUrlQ.current) {
      lastUrlQ.current = qParam;
      setQ(qParam);
    }
  }, [qParam]);
  function updateParams(patch: {
    q?: string;
    mode?: "all" | "recommendations" | "places";
    sort?: "recent" | "rating_desc" | "rating_asc" | "experiences_desc" | "experiences_asc";
    categoryId?: string;
  }) {
    const params = new URLSearchParams(searchParams.toString());
    const apply = (key: string, value: string | undefined, isDefault: boolean) => {
      if (value === undefined || value === "" || isDefault) params.delete(key);
      else params.set(key, value);
    };
    if ("q" in patch) apply("q", patch.q, false);
    if ("mode" in patch) apply("mode", patch.mode, patch.mode === "all");
    if ("sort" in patch) apply("sort", patch.sort, patch.sort === "recent");
    if ("categoryId" in patch) apply("categoryId", patch.categoryId, false);
    const qs = params.toString();
    router.replace(`/busca${qs ? `?${qs}` : ""}`, { scroll: false });
  }
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Foco automático ao abrir a Busca (decisão de Theo em 2026-12-29 às
  // 22:32), sem abrir o teclado virtual indevido no celular: só foca
  // quando o ponteiro principal é preciso (mouse/trackpad). No toque, a
  // pessoa vê a descoberta e toca no campo se quiser digitar.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) {
      searchInputRef.current?.focus();
    }
  }, []);

  // Ordenação mora na Busca, não na Home (decisão de Theo em 2026-12-29
  // às 19:20), com TODAS as cinco ordenações do seletor antigo da Home:
  // a redução para três foi revertida por ele no mesmo dia às 19:34
  // ("E você não colocou todas as ordenações que tinham anteriormente").
  // Valores conferidos no histórico do código (SORT_OPTIONS antigo):
  // recent, experiences_desc, experiences_asc, rating_desc, rating_asc.
  const sortParam = searchParams.get("sort");
  const sort = (
    ["recent", "rating_desc", "rating_asc", "experiences_desc", "experiences_asc"] as const
  ).includes(sortParam as never)
    ? (sortParam as "recent" | "rating_desc" | "rating_asc" | "experiences_desc" | "experiences_asc")
    : "recent";
  const recQuery = useInfiniteRecommendations({ q, collectionId, categoryId, sort, limit: SEARCH_PAGE_SIZE });
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = recQuery;
  const recItems = data?.pages.flatMap((page) => page.items) ?? [];
  // Locais na busca (decisão de Theo, 2026-12-29): Recommendation continua
  // sendo a raiz; Place aparece como resultado próprio, distinguido, e
  // agrupado por localização para dar para "ver por localização".
  const modeParam = searchParams.get("mode");
  const mode = (["all", "recommendations", "places"] as const).includes(modeParam as never)
    ? (modeParam as "all" | "recommendations" | "places")
    : "all";
  const placesQuery = useInfinitePlaces(q);
  const places = placesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const showRecommendations = mode !== "places";
  const showPlaces = mode !== "recommendations";
  const placeGroups = groupPlacesByLocation(places);
  // Totalizador logo abaixo do campo de busca (pedido de Theo em
  // 2026-12-29 às 19:36: "Acho melhor colocar o totalizador de
  // resultados embaixo logo embaixo da do buscar" — "Para eu ter uma
  // noção de quantos resultados trouxe."). Total real do filtro atual
  // (termo, modo e categoria; ordenação não muda o total), vindo da API
  // — não é a contagem do lote carregado. Sem badge de urgência: texto
  // calmo, e o anúncio por role="status" só muda quando o total muda,
  // nunca a cada lote da rolagem.
  const recTotal = data?.pages[0]?.total;
  const placesTotal = placesQuery.data?.pages[0]?.total;
  const totalsReady =
    (!showRecommendations || recTotal !== undefined) &&
    (!showPlaces || placesTotal !== undefined);
  const fmt = (n: number) => n.toLocaleString("pt-BR");
  const totalLabel = !totalsReady
    ? "Contando resultados…"
    : mode === "recommendations"
      ? `${fmt(recTotal ?? 0)} ${recTotal === 1 ? "recomendação" : "recomendações"}`
      : mode === "places"
        ? `${fmt(placesTotal ?? 0)} ${placesTotal === 1 ? "local" : "locais"}`
        : `${fmt((recTotal ?? 0) + (placesTotal ?? 0))} ${(recTotal ?? 0) + (placesTotal ?? 0) === 1 ? "resultado" : "resultados"} · ${fmt(recTotal ?? 0)} ${recTotal === 1 ? "recomendação" : "recomendações"} · ${fmt(placesTotal ?? 0)} ${placesTotal === 1 ? "local" : "locais"}`;
  const totalsStale = isPlaceholderData || placesQuery.isPlaceholderData;

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen p-4 flex flex-col gap-4">
      {/* Tela da barra de navegação não tem seta de voltar (Theo,
          2026-12-30): a barra já diz onde a pessoa está. O h1 fica só
          para leitor de tela. */}
      <h1 className="sr-only">Buscar</h1>
      <header className="flex items-center gap-2">
        <input
          ref={searchInputRef}
          aria-label="Buscar recomendações e locais"
          enterKeyHint="search"
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            lastUrlQ.current = e.target.value;
            updateParams({ q: e.target.value });
          }}
          placeholder="Buscar recomendações e locais..."
          className="min-h-11 flex-1 rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-text placeholder:text-neutral"
        />
      </header>
      <p
        role="status"
        aria-busy={!totalsReady}
        className={`-mt-1 min-h-5 text-sm text-neutral transition-opacity ${totalsStale ? "opacity-60" : ""}`}
      >
        {totalLabel}
      </p>
      {/* Hierarquia dos controles (correção do defeito apontado por Theo
          em 2026-12-29 às 19:34: "tá com o botão todas embaixo dos
          filtros das ordenações que eu te pedi", coisa "extremamente
          esquisita"). Antes eram três fileiras de pílulas empilhadas com
          o mesmo peso e o chip "Todas" nascia sozinho na fileira de
          categorias, órfão, enquanto as categorias não chegavam.
          Agora: modos como controle segmentado de largura total (nível
          principal), e ordenação e categoria como grupos rotulados,
          agrupados com respiro menor entre si do que para os resultados.
          O grupo de categorias só existe quando há categorias: sem
          categorias, sem fileira órfã; carregando, sem skeleton.
          E não existe chip "Todas" (correção de Theo em 2026-12-29 às
          19:44: "Não, não, não, não, não, não. O chip todas não deve
          existir." — "Já tem o botão tudo." "Um é filtro, outro é
          ordenação." "Não precisa escrever o todas."): o modo Tudo já
          cobre o sentido de tudo, categoria é filtro, ordenação é outra
          coisa; sem categoria selecionada já significa tudo, e tocar de
          novo na categoria ativa limpa o filtro. */}
      <section aria-label="Filtros e ordenação da busca" className="flex flex-col gap-3">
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
              onClick={() => updateParams({ mode: value })}
              className={`min-h-11 flex-1 rounded-full border px-3 text-sm active:scale-[0.98] ${
                mode === value
                  ? "bg-primary font-semibold text-white border-primary"
                  : "bg-surface text-text border-neutral/75"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {/* Ordenação nas cinco pílulas com ícone lucide + texto (forma
            definida por Theo em 2026-12-29 às 19:20, linguagem dos chips
            de coleção; conjunto completo restaurado às 19:34). Ícone
            sempre com label (Jakob), alvo de 44px, ativo inequívoco além
            da cor (aria-pressed + semibold + ícone mais grosso), sem
            skeleton: controle fixo. Só aparece quando há recomendações
            na tela; locais seguem por localização. */}
        {showRecommendations && (
          <div className="flex flex-col gap-1.5">
            <span id="busca-ordenar-label" className="text-sm text-neutral">
              Ordenar por
            </span>
            <div
              className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
              role="group"
              aria-labelledby="busca-ordenar-label"
            >
              {([
                { value: "recent", label: "Recentes", icon: Clock },
                { value: "rating_desc", label: "Melhores avaliados", icon: Star },
                { value: "rating_asc", label: "Piores avaliados", icon: StarOff },
                { value: "experiences_desc", label: "Mais experimentados", icon: Users },
                { value: "experiences_asc", label: "Menos experimentados", icon: User },
              ] as const).map(({ value, label, icon: Icon }) => {
                const active = sort === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateParams({ sort: value })}
                    className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm active:scale-[0.98] ${
                      active
                        ? "bg-olive font-semibold text-white"
                        : "border border-neutral/75 bg-surface text-text"
                    }`}
                  >
                    <Icon size={16} strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {/* Categoria é filtro, sem chip "Todas" (Theo, 2026-12-29 às
            19:44–19:45): nenhuma selecionada já é tudo; tocar de novo
            na ativa limpa o filtro. Sem skeleton em controle fixo
            (feedback das 19:18); as categorias são dados e o grupo
            inteiro só entra quando elas existem. */}
        {showRecommendations && (categories?.length ?? 0) > 0 && (
          <div className="flex flex-col gap-1.5">
            <span id="busca-categoria-label" className="text-sm text-neutral">
              Categoria
            </span>
            <div
              className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
              role="group"
              aria-labelledby="busca-categoria-label"
              aria-busy={categoriesLoading}
            >
              {(categories ?? []).map((c) => {
                const active = categoryId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={
                      active
                        ? `Categoria ${c.name}, selecionada. Toque para limpar o filtro`
                        : `Filtrar pela categoria ${c.name}`
                    }
                    onClick={() => updateParams({ categoryId: active ? undefined : c.id })}
                    className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm active:scale-[0.98] ${
                      active
                        ? "bg-olive font-semibold text-white border-olive"
                        : "bg-surface text-text border-neutral/75"
                    }`}
                  >
                    <Tag aria-hidden="true" size={14} /> {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
      {/* Só os resultados carregam: skeleton apenas no frio; ao digitar ou
          trocar o filtro, os resultados anteriores ficam (levemente
          esmaecidos) até os novos chegarem. */}
      {showRecommendations && (
        <section aria-labelledby="busca-recomendacoes" className="flex flex-col gap-3">
          <h2 id="busca-recomendacoes" className="font-display text-lg text-text">
            Recomendações
          </h2>
          {isLoading && !data && <RecommendationCardsSkeleton />}
          {error && !data && (
            <ErrorState
              message="A busca não respondeu agora. Confira sua conexão e tente de novo."
              onRetry={() => refetch()}
            />
          )}
          {error && data && <StaleDataNotice onRetry={() => refetch()} />}
          {!isFetching && recItems.length === 0 && (
            // Estado vazio útil (Theo, 2026-12-29 às 19:45): sem
            // resultado, sugere criar o item na hora, já com o termo
            // buscado — nada de tela morta. Com filtro de categoria,
            // limpar o filtro também é caminho (tocar de novo na ativa).
            <EmptyState
              message={
                q.trim()
                  ? `Nada encontrado para "${q.trim()}". Quer registrar agora?`
                  : "Nenhuma recomendação por aqui ainda. Quer registrar a primeira?"
              }
              actionLabel={q.trim() ? `Criar "${q.trim()}"` : "Criar recomendação"}
              onAction={() => openQuickAdd({ initialName: q.trim() || undefined })}
              secondaryLabel={categoryId ? "Limpar filtro de categoria" : undefined}
              onSecondary={categoryId ? () => updateParams({ categoryId: undefined }) : undefined}
            />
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
          <h2 id="busca-locais" className="font-display text-lg text-text">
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
          {placesQuery.error && placesQuery.data && (
            <StaleDataNotice onRetry={() => placesQuery.refetch()} />
          )}
          {!placesQuery.isFetching && placesQuery.data && places.length === 0 && (
            <EmptyState
              message={
                q.trim()
                  ? `Nenhum local encontrado para "${q.trim()}". Locais nascem junto de uma recomendação.`
                  : "Nenhum local cadastrado ainda. Locais nascem junto de uma recomendação."
              }
              actionLabel="Criar recomendação"
              onAction={() => openQuickAdd({ initialName: q.trim() || undefined })}
            />
          )}
          <div aria-busy={placesQuery.isFetching} className="flex flex-col gap-4">
            {placeGroups.map((group) => (
              <section key={group.label} aria-label={`Locais em ${group.label}`} className="flex flex-col gap-2">
                <h3 className="text-sm font-medium text-olive-accent">{group.label}</h3>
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
                          <MapPin size={18} aria-hidden="true" className="shrink-0 text-olive-accent" />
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
          <h1 className="sr-only">Buscar</h1>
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
                className={`min-h-11 flex-1 rounded-full border px-3 text-sm ${
                  i === 0 ? "bg-primary font-semibold text-white border-primary" : "bg-surface text-text border-neutral/75"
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