import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export interface ApiTokenInfo {
  id: string;
  name: string;
  prefix: string;
  scope: string;
  expiresAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

// ADR-006: token de agente, leitura, 90 dias. O token em claro só vem
// na criação; a lista mostra prefixo, validade e último uso.
export function useApiTokens() {
  return useQuery({
    queryKey: ["api-tokens"],
    queryFn: () => apiClient.get<ApiTokenInfo[]>("/auth/api-tokens"),
  });
}

export function useCreateApiToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      apiClient.post<ApiTokenInfo & { token: string }>("/auth/api-tokens", { name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["api-tokens"] }),
  });
}

export function useRevokeApiToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/auth/api-tokens/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["api-tokens"] }),
  });
}
