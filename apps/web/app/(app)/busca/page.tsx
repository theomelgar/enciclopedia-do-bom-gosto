"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, Suspense } from "react";
import { useRecommendations } from "@/hooks/use-recommendations";
import { ErrorState } from "@/components/ErrorState";
import { RecommendationCard } from "@/components/RecommendationCard";
import { RecommendationCardsSkeleton, Skeleton } from "@/components/Skeleton";
import { useRecommendationCategories } from "@/hooks/use-categories";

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

  return (
    <main className="min-h-screen p-4 flex flex-col gap-4">
      <header className="flex items-center gap-2">
        <button aria-label="Voltar" onClick={() => router.back()} className="text-2xl">←</button>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar recomendações..."
          className="flex-1 rounded-xl bg-surface px-4 py-3 text-text placeholder:text-neutral"
          autoFocus
        />
      </header>
        {/* Filtro estável: reserva a altura dos chips enquanto as categorias
            carregam, sem empurrar os resultados quando elas chegam. */}
        {categoriesLoading && (
          <div role="status" aria-label="Carregando categorias" className="flex gap-2 overflow-hidden -mx-4 px-4 pb-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full" />
            ))}
          </div>
        )}
        {categories && categories.length > 0 && (
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1">
          <button
            onClick={() => setCategoryId(undefined)}
            className={`shrink-0 min-h-11 flex items-center rounded-full px-4 text-sm border active:scale-[0.98] ${
              categoryId === undefined
                ? "bg-primary text-white border-primary"
                : "bg-surface text-text border-neutral/20"
            }`}
          >
            Todas
          </button>
          {categories.map((c) => {
            const active = categoryId === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setCategoryId(active ? undefined : c.id)}
                className={`shrink-0 min-h-11 flex items-center rounded-full px-4 text-sm border active:scale-[0.98] ${
                  active
                    ? "bg-primary text-white border-primary"
                    : "bg-surface text-text border-neutral/20"
                }`}
              >
                {c.icon ? `${c.icon} ` : ""}{c.name}
              </button>
            );
          })}
        </div>
      )}
      {/* Só os resultados carregam: skeleton apenas no frio; ao digitar ou
          trocar o filtro, os resultados anteriores ficam (levemente
          esmaecidos) até os novos chegarem. */}
      {isLoading && !data && <RecommendationCardsSkeleton />}
      {error && !data && (
        <ErrorState
          message="A busca não respondeu agora. Confira sua conexão e tente de novo."
          onRetry={() => refetch()}
        />
      )}
        {!isFetching && data?.items.length === 0 && (
        <p className="text-neutral text-sm">Nada encontrado.</p>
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
    </main>
  );
}

export default function BuscaPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen p-4 flex flex-col gap-4">
          <Skeleton className="h-12 w-full rounded-xl" />
          <RecommendationCardsSkeleton />
        </main>
      }
    >
      <BuscaContent />
    </Suspense>
  );
}