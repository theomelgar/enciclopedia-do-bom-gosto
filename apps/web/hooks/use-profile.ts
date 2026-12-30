"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { supabase } from "@/lib/supabase-client";
import { preparePhoto } from "@/lib/compress-photo";

export function useUploadAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const compressed = await preparePhoto(file);
      const { path, token } = await apiClient.post<{
        uploadUrl: string; path: string; token: string;
      }>("/storage/sign-upload", { fileName: "avatar.jpg", contentType: "image/jpeg" });
      await supabase.storage.from("recommendation-photos").uploadToSignedUrl(path, token, compressed, { contentType: "image/jpeg" });
      await apiClient.patch("/auth/me", { avatarUrl: path });
      return path;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      queryClient.invalidateQueries({ queryKey: ["auth", "me", "avatar-url"] });
    },
  });
}
// Excluir foto de perfil (complemento de Theo em 2026-12-29 às 19:22;
// exclusão de verdade confirmada às 19:35): PATCH /auth/me
// { avatarUrl: null } e a API apaga também o objeto antigo do bucket
// (idem ao trocar de foto), sem quebrar o perfil se a remoção falhar.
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
