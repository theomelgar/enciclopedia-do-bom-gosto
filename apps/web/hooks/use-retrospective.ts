import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { RecommendationCardItem } from "@/components/RecommendationCard";

export interface RetrospectiveExperience {
  id: string;
  visitedAt: string;
  rating: string | number;
  comment: string | null;
  place: { id: string; name: string } | null;
  author: { id: string; name: string; avatarUrl: string | null };
  recommendation: RecommendationCardItem;
}

export interface Retrospective {
  year: number;
  totals: {
    experiences: number;
    recommendations: number;
    places: number;
    averageRating: number | null;
  };
  experiences: RetrospectiveExperience[];
  wantPending: RecommendationCardItem[];
}

// GET /recommendations/retrospective — só dados do próprio Space.
export function useRetrospective(year: number) {
  return useQuery({
    queryKey: ["retrospective", year],
    queryFn: () => apiClient.get<Retrospective>(`/recommendations/retrospective?year=${year}`),
  });
}
