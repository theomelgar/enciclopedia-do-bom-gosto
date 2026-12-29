"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { useState, Suspense } from "react";
import { useRecommendations } from "@/hooks/use-recommendations";
import { ErrorState } from "@/components/ErrorState";
import { RecommendationCard } from "@/components/RecommendationCard";
import { RecommendationCardsSkeleton, RowsSkeleton, Skeleton } from "@/components/Skeleton";
import { usePlaces, type PlaceListItem } from "@/hooks/use-places";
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

function BuscaContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const collectionId = searchParams.get("collectionId") ?? undefined;
  const [categoryId, setCategoryId] = useState<string | undefined>(
    searchParams.get("categoryId") ?? undefined,
  );
  const { data: categories, isLoading: categoriesLoading } = useRecommendationCategories("");
  const [q, setQ] = useState(searchParams.get("q") ?? "");

  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = useRecommendations({ q, collectionId, categoryId, limit: 20 });
  // Locais na busca (decisão de Theo, 2026-12-29): Recommendation continua
  // sendo a raiz; Place aparece como resultado próprio, distinguido, e
  // agrupado por localização para dar para "ver por localização".
  const [mode, setMode] = useState<"all" | "recommendations" | "places">("all");
  const placesQuery = usePlaces(q);
  const places = placesQuery.data ?? [];
  const showRecommendations = mode !== "places";
  const showPlaces = mode !== "recommendations";
  const placeGroups = groupPlacesByLocation(places);
  const totalResults =
    (showRecommendations ? data?.items.length ?? 0 : 0) + (showPlaces ? places.length : 0);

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
        {/* Filtro estável: reserva a altura dos chips enquanto as categorias
            carregam, sem empurrar os resultados quando elas chegam. */}
        {showRecommendations && categoriesLoading && (
          <div role="status" aria-label="Carregando categorias" className="flex gap-2 overflow-hidden -mx-4 px-4 pb-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full" />
            ))}
          </div>
        )}
        {showRecommendations && categories && categories.length > 0 && (
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1">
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
          {categories.map((c) => {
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
          {!isFetching && data?.items.length === 0 && (
            <p className="text-neutral text-sm">Nenhuma recomendação encontrada.</p>
          )}
          <ul
            aria-busy={isFetching}
            className={`grid grid-cols-2 gap-3 sm:grid-cols-3 transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}
          >
            {data?.items.map((rec) => (
              <li key={rec.id}>
                <RecommendationCard recommendation={rec} href={`/recomendacoes/${rec.id}`} />
              </li>
            ))}
          </ul>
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
        </section>
      )}
    </main>
  );
}

export default function BuscaPage() {
  return (
    <Suspense
      fallback={
        <main id="conteudo" tabIndex={-1} className="min-h-screen p-4 flex flex-col gap-4">
          <Skeleton className="h-12 w-full rounded-xl" />
          <RecommendationCardsSkeleton />
        </main>
      }
    >
      <BuscaContent />
    </Suspense>
  );
}