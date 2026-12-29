"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { supabase } from "@/lib/supabase-client";

export function useUploadAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const ext = file.name.split(".").pop();
      const { path, token } = await apiClient.post<{
        uploadUrl: string; path: string; token: string;
      }>("/storage/sign-upload", { fileName: `avatar.${ext}`, contentType: file.type });
      await supabase.storage.from("recommendation-photos").uploadToSignedUrl(path, token, file);
      await apiClient.patch("/auth/me", { avatarUrl: path });
      return path;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      queryClient.invalidateQueries({ queryKey: ["auth", "me", "avatar-url"] });
    },
  });
}
// Excluir foto de perfil (complemento de Theo em 2026-12-29 às 19:22):
// limpa a referência via PATCH /auth/me { avatarUrl: null } — o schema já
// aceitava nullable. Ressalva: o arquivo continua no bucket de storage;
// apagar o objeto é item separado (bucket de fotos).
export function useRemoveAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await apiClient.patch("/auth/me", { avatarUrl: null });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      queryClient.invalidateQueries({ queryKey: ["auth", "me", "avatar-url"] });
      queryClient.invalidateQueries({ queryKey: ["spaces", "members"] });
    },
  });
}
