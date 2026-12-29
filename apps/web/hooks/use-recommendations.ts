"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

interface RecommendationListItem {
  id: string;
  name: string;
  status: string;
  verdict: string | null;
  rating: string | null;
  category: { name: string; icon: string | null } | null;
  photos: { id: string; url: string }[];
}

interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  // Total de resultados do filtro atual (totalizador da Busca, Theo em
  // 2026-12-29 às 19:36). Opcional por compatibilidade.
  total?: number;
}

interface RecommendationFilters {
  q?: string;
  status?: string;
  collectionId?: string;
  categoryId?: string;
  sort?: "recent" | "experiences_desc" | "experiences_asc" | "rating_desc" | "rating_asc";
  limit?: number;
}

// GET /recommendations — contrato em API_SPEC.md §Recommendations
export function useRecommendations(filters: RecommendationFilters = {}) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.collectionId) params.set("collectionId", filters.collectionId);
  if (filters.categoryId) params.set("categoryId", filters.categoryId);
  if (filters.sort) params.set("sort", filters.sort);
  params.set("limit", String(filters.limit ?? 10));

  return useQuery({
    queryKey: ["recommendations", filters],
    queryFn: () => apiClient.get<CursorPage<RecommendationListItem>>(`/recommendations?${params}`),
    // Loading granular: trocar busca/filtro/ordenação mantém os resultados
    // anteriores na tela (isPlaceholderData) em vez de voltar ao skeleton;
    // skeleton só no carregamento frio, sem nada lido ainda.
    placeholderData: keepPreviousData,
  });
}

// Busca infinita em lotes (decisão de Theo em 2026-12-29 às 19:17): sem
// termo/filtro, a busca mostra tudo que existe na base, em grade de 2
// colunas, carregando 30 por vez com rolagem contínua e sem paginação
// numerada — descoberta de quem não sabe o que procura. É a própria base,
// finita, com fim perceptível; não é feed de retenção. O cursor já existia
// na API (inclusive com termo, pela ordem de relevância).
export const SEARCH_PAGE_SIZE = 30;

export function useInfiniteRecommendations(filters: RecommendationFilters = {}) {
  return useInfiniteQuery({
    queryKey: ["recommendations", "infinite", filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams();
      if (filters.q) params.set("q", filters.q);
      if (filters.status) params.set("status", filters.status);
      if (filters.collectionId) params.set("collectionId", filters.collectionId);
      if (filters.categoryId) params.set("categoryId", filters.categoryId);
      if (filters.sort) params.set("sort", filters.sort);
      params.set("limit", String(filters.limit ?? SEARCH_PAGE_SIZE));
      if (pageParam) params.set("cursor", pageParam);
      return apiClient.get<CursorPage<RecommendationListItem>>(`/recommendations?${params}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });
}
