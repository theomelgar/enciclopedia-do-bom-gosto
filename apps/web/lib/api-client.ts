import { ensureLegacySessionMigrated, supabase } from "./supabase-client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333/v1";

// RFC 7807 (application/problem+json) — ver API_SPEC.md §Convenções / HttpExceptionFilter.
export class ApiError extends Error {
  constructor(
    public status: number,
    public title: string,
    public detail?: string,
    // Membros de extensão do problem+json (ex.: existingPlace no 409 da
    // deduplicação com trava de local, Theo em 2026-12-29 às 19:52).
    public existingPlace?: { id: string; name: string; address?: string | null },
  ) {
    super(detail ?? title);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  await ensureLegacySessionMigrated();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });

  if (!res.ok) {
    const problem = await res.json().catch(() => ({}));
    throw new ApiError(res.status, problem.title ?? res.statusText, problem.detail, problem.existingPlace);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
