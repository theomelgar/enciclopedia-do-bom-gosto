"use client";
import { apiClient } from "@/lib/api-client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DAYS_OF_WEEK, type DayOfWeek, type OpeningHours, type UpdatePlaceInput } from "@ebg/shared-types";

export const DAY_LABEL: Record<DayOfWeek, string> = {
  mon: "Segunda",
  tue: "Terça",
  wed: "Quarta",
  thu: "Quinta",
  fri: "Sexta",
  sat: "Sábado",
  sun: "Domingo",
};
export { DAYS_OF_WEEK };

export interface PlaceDetail {
  id: string;
  name: string;
  address?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  category?: { name: string; icon: string | null } | null;
  phone?: string | null;
  whatsapp?: string | null;
  instagram?: string | null;
  website?: string | null;
  openingHours?: OpeningHours;  notes?: string | null;
  photos?: { url: string; kind: string }[];
  recommendations: {
    lastPrice: string | null;
    recommendation: {
      id: string;
      name: string;
      status: "WANT_TO_TRY" | "EXPERIENCED" | "DISCARDED";
      verdict: "RECOMMEND" | "EMERGENCY_ONLY" | "NOT_RECOMMEND" | null;
      rating: string | null;
      category: { name: string; icon: string | null } | null;
      photos: { url: string }[];
    };
  }[];
  experiences?: {
    id: string;
    rating: number;
    comment: string | null;
    visitedAt: string;
    author: { name: string; avatarUrl: string | null };
    recommendation: { id: string; name: string };
  }[];
}

// GET /places/:id — API_SPEC.md §Places
export function usePlace(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["places", id],
    queryFn: () => apiClient.get<PlaceDetail>(`/places/${id}`),
    // Loading granular: vindo do Perto de mim, da lista de locais ou do
    // detalhe de uma recomendação, nome/endereço/coords já foram lidos —
    // o cabeçalho aparece de imediato (isPlaceholderData) e só o conteúdo
    // fica em skeleton até o detalhe chegar.
    placeholderData: (): PlaceDetail | undefined => {
      for (const [, data] of queryClient.getQueriesData({ queryKey: ["places"] })) {
        const raw = data as
          | { items?: Array<Partial<PlaceDetail>> }
          | Array<Partial<PlaceDetail>>
          | undefined;
        const items = Array.isArray(raw) ? raw : raw?.items;
        const found = items?.find((p) => p?.id === id);
        if (found?.name) return { ...found, id, name: found.name, recommendations: [] };
      }
      for (const [, data] of queryClient.getQueriesData({ queryKey: ["recommendations"] })) {
        const detail = data as
          | {
              places?: Array<{
                place: {
                  id: string;
                  name: string;
                  address: string | null;
                  latitude: number | null;
                  longitude: number | null;
                };
              }>;
            }
          | undefined;
        const found = detail?.places?.find((p) => p.place?.id === id)?.place;
        if (found) return { ...found, recommendations: [] };
      }
      return undefined;
    },
    enabled: !!id,
  });
}

// PATCH /places/:id — API_SPEC.md §Places
export function useUpdatePlace(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdatePlaceInput) => apiClient.patch<PlaceDetail>(`/places/${id}`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["places", id] }); // plural — mesmo bug já visto em outros hooks
    },
  });
}