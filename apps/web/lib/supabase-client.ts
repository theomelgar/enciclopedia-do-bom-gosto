"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Session } from "@supabase/supabase-js";
import { supabaseCookieOptions } from "./supabase-cookie-options";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;

// Sessão em cookie via @supabase/ssr: o middleware consegue reconhecer e
// renovar a sessão antes da tela abrir. O cliente do navegador continua
// sendo quem faz login por senha, passkey e magic link (PKCE), além de
// storage e do Authorization header da API.
// Passkeys (WebAuthn) — beta, requer opt-in explícito.
export const supabase = createBrowserClient(
  supabaseUrl,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    cookieOptions: supabaseCookieOptions,
    auth: {
      experimental: { passkey: true },
    },
  },
);

function legacyStorageKey(): string | null {
  try {
    const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
    return projectRef ? `sb-${projectRef}-auth-token` : null;
  } catch {
    return null;
  }
}

export function clearLegacySessionStorage() {
  if (typeof window === "undefined") return;
  const key = legacyStorageKey();
  if (!key) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage indisponível não pode impedir login/logout.
  }
}

// Qualquer sessão nova em cookie aposenta a cópia antiga em localStorage.
// Isso impede que um logout ressuscite a sessão anterior na próxima visita.
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session) clearLegacySessionStorage();
  });
}

let legacyMigration: Promise<Session | null> | null = null;

// Migração única de quem já estava logado antes dos cookies: lê a sessão
// antiga do localStorage e a entrega ao cliente novo, que grava o cookie.
// Sem isso, o primeiro deploy deslogaria Theo e Mote à força.
export function ensureLegacySessionMigrated(): Promise<Session | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (legacyMigration) return legacyMigration;

  legacyMigration = (async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      clearLegacySessionStorage();
      return data.session;
    }

    const key = legacyStorageKey();
    if (!key) return null;

    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      return null;
    }
    if (!raw) return null;

    try {
      const legacy = JSON.parse(raw) as Partial<Session>;
      if (!legacy.access_token || !legacy.refresh_token) {
        clearLegacySessionStorage();
        return null;
      }

      const { data: migrated, error } = await supabase.auth.setSession({
        access_token: legacy.access_token,
        refresh_token: legacy.refresh_token,
      });
      if (error || !migrated.session) return null;

      clearLegacySessionStorage();
      return migrated.session;
    } catch {
      clearLegacySessionStorage();
      return null;
    }
  })();

  return legacyMigration;
}
