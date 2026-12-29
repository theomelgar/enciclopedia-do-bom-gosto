"use client";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export interface PlaceListItem {
  id: string;
  name: string;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
  category: { name: string; icon: string | null } | null;
  _count: { recommendations: number };
}

// GET /places?q= — locais encontráveis por nome/localização na busca
// (decisão de Theo, 2026-12-29). Place segue entidade de apoio da
// Recommendation (INV-001/ADR-001); a busca só o torna visível.
export function usePlaces(q = "") {
  const params = new URLSearchParams({ limit: "50" });
  if (q.trim()) params.set("q", q.trim());
  return useQuery({
    queryKey: ["places", "search", q.trim()],
    queryFn: () => apiClient.get<{ items: PlaceListItem[] }>(`/places?${params}`),
    select: (data) => data.items,
    placeholderData: keepPreviousData,
  });
}

// Locais na busca infinita, mesmo lote de 30 das recomendações (decisão de
// Theo em 2026-12-29 às 19:17). O cursor de GET /places já funcionava com
// e sem termo.
export function useInfinitePlaces(q = "") {
  return useInfiniteQuery({
    queryKey: ["places", "search", "infinite", q.trim()],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "30" });
      if (q.trim()) params.set("q", q.trim());
      if (pageParam) params.set("cursor", pageParam);
      return apiClient.get<{ items: PlaceListItem[]; nextCursor: string | null; total?: number }>(`/places?${params}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });
}
