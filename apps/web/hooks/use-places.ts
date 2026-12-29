"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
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
