"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { SetVerdictInput } from "@ebg/shared-types";

export interface RecommendationDetail {
  id: string;
  name: string;
  description: string | null;
  status: "WANT_TO_TRY" | "EXPERIENCED" | "DISCARDED";
  verdict: "RECOMMEND" | "EMERGENCY_ONLY" | "NOT_RECOMMEND" | null;
  rating: string | null;
  category: { id: string; name: string; icon?: string | null } | null;
  brand: { id: string; name: string } | null;
  places: Array<{
    id: string;
    lastPrice: string | null;
    notes: string | null;
    place: { id: string; name: string; address: string | null; latitude: number | null; longitude: number | null };  }>;
  purchaseLinks: Array<{ id: string; label: string; url: string; kind: string }>;
  experiences: Array<{
    id: string;
    rating: string; // Decimal serializado — usar Number(exp.rating) para exibir/editar
    comment: string | null;
    visitedAt: string;
    author: { id: string; name: string; avatarUrl: string | null };
    place: { id: string; name: string } | null;
  }>;
  photos: Array<{ id: string; url: string; kind: string }>;
  collections: Array<{
    collection: { id: string; name: string; icon: string | null };
  }>;
}

// Forma mínima que um card já carregado conhece da recomendação.
interface CachedRecommendationSummary {
  id: string;
  name: string;
  status?: RecommendationDetail["status"];
  verdict?: RecommendationDetail["verdict"];
  rating?: string | null;
  category?: { id?: string; name: string; icon?: string | null } | null;
  photos?: Array<{ id?: string; url: string; kind?: string }>;
}

function summaryToPlaceholder(s: CachedRecommendationSummary): RecommendationDetail {
  return {
    id: s.id,
    name: s.name,
    description: null,
    status: s.status ?? "WANT_TO_TRY",
    verdict: s.verdict ?? null,
    rating: s.rating ?? null,
    category: s.category
      ? { id: s.category.id ?? "", name: s.category.name, icon: s.category.icon ?? null }
      : null,
    brand: null,
    places: [],
    purchaseLinks: [],
    experiences: [],
    photos: (s.photos ?? []).map((p, i) => ({ id: p.id ?? `cached-${i}`, url: p.url, kind: p.kind ?? "" })),
    collections: [],
  };
}

// Procura a recomendação nos caches de lista já lidos (home/busca/sugestões,
// itens de uma coleção, itens de um local) para semear o detalhe.
function findCachedSummary(
  queryClient: ReturnType<typeof useQueryClient>,
  id: string,
): CachedRecommendationSummary | undefined {
  for (const [, data] of queryClient.getQueriesData({ queryKey: ["recommendations"] })) {
    const page = data as { items?: CachedRecommendationSummary[] } | CachedRecommendationSummary[] | undefined;
    const items = Array.isArray(page) ? page : page?.items;
    const found = items?.find((item) => item?.id === id);
    if (found) return found;
  }
  for (const [, data] of queryClient.getQueriesData({ queryKey: ["collections"] })) {
    const detail = data as
      | { recommendations?: Array<{ recommendation: CachedRecommendationSummary }> }
      | undefined;
    const found = detail?.recommendations?.find((r) => r.recommendation?.id === id)?.recommendation;
    if (found) return found;
  }
  for (const [, data] of queryClient.getQueriesData({ queryKey: ["places"] })) {
    const place = data as
      | {
          recommendations?: Array<{
            lastPrice?: string | null;
            recommendation?: CachedRecommendationSummary;
          } & Partial<CachedRecommendationSummary>>;
          items?: CachedRecommendationSummary[];
        }
      | undefined;
    const fromPlace = place?.recommendations
      ?.map((r) => r.recommendation ?? (r as CachedRecommendationSummary))
      .find((r) => r?.id === id);
    if (fromPlace) return fromPlace;
    const fromItems = place?.items?.find((item) => item?.id === id);
    if (fromItems) return fromItems;
  }
  return undefined;
}

// GET /recommendations/:id — contrato em API_SPEC.md §Recommendations
export function useRecommendation(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["recommendations", id],
    queryFn: () => apiClient.get<RecommendationDetail>(`/recommendations/${id}`),
    enabled: !!id,
    // Loading granular: vindo de um card, nome/foto/veredito/nota já foram
    // lidos — a tela mostra a identidade de imediato (isPlaceholderData) e
    // só o restante (onde/comprar/experiências) fica em skeleton.
    placeholderData: () => {
      const summary = findCachedSummary(queryClient, id);
      return summary ? summaryToPlaceholder(summary) : undefined;
    },
  });
}

export function useSetVerdict(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SetVerdictInput) =>
      apiClient.post(`/recommendations/${id}/verdict`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recommendations", id] });
      qc.invalidateQueries({ queryKey: ["recommendations"] });
    },
  });
}

// PATCH /recommendations/:id — edição de campos livres (categoria, descrição)
export function useUpdateRecommendation(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: { categoryName?: string; categoryId?: string | null; description?: string }) =>
      apiClient.patch(`/recommendations/${id}`, dto),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["recommendations", id] }),
  });
}

export function useDeleteRecommendation(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.delete(`/recommendations/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["recommendations"] }),
  });
}