"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Session } from "@supabase/supabase-js";
import { supabaseCookieOptions } from "./supabase-cookie-options";
import { createLegacySessionCache, sessionCookieNames } from "./legacy-session";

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

function removeLegacyStorage() {
  const key = legacyStorageKey();
  if (!key) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage indisponível não pode impedir login/logout.
  }
}

// Apaga o cookie de sessão inteiro e todos os pedaços (.0, .1, ...).
// O signOut já faz isso quando dá certo; aqui é a garantia quando ele
// falha (sem rede) ou quando uma migração atrasada regravou o cookie
// depois do logout.
function deleteSessionCookies() {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  sessionCookieNames(document.cookie, legacyStorageKey()).forEach((name) => {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  });
}

// Cache do resultado da migração. Antes ele nunca era limpo: no logout o
// cookie sumia, mas a tela de login recebia a sessão antiga da memória e
// mandava para /home, e o middleware devolvia para /login, em loop
// (Theo, 2026-12-30, na PWA instalada). Ver legacy-session.js.
const legacyMigration = createLegacySessionCache<Session>();

export function clearLegacySessionStorage() {
  if (typeof window === "undefined") return;
  // Além da cópia antiga, esquece o resultado guardado da migração:
  // sessão nova em cookie aposenta os dois.
  legacyMigration.reset();
  removeLegacyStorage();
}

// Logout completo do lado do navegador: cancela a migração em andamento,
// apaga a cópia antiga e todos os pedaços do cookie. Sem isso, uma
// migração atrasada ou o cache em memória ressuscitam a sessão.
function forgetSessionAfterSignOut() {
  legacyMigration.invalidate();
  removeLegacyStorage();
  deleteSessionCookies();
}

if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((event, session) => {
    // Qualquer sessão nova em cookie aposenta a cópia antiga em
    // localStorage. Isso impede que um logout ressuscite a sessão
    // anterior na próxima visita.
    if (session) clearLegacySessionStorage();
    // Sair em outra aba (ou por outro caminho) também mata o cache e
    // os pedaços do cookie nesta aba.
    if (event === "SIGNED_OUT") forgetSessionAfterSignOut();
  });
}

// Sair sem deixar a sessão pela metade: invalida a migração antes, para
// ela não regravar o cookie durante o signOut, e limpa tudo no fim mesmo
// se o signOut falhar (sem rede, o refresh token pode continuar válido
// no servidor até expirar, mas nada resta neste navegador).
export async function signOutAndClearSession(): Promise<void> {
  legacyMigration.invalidate();
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  } catch {
    // A limpeza local abaixo é o que garante o logout neste aparelho.
  } finally {
    forgetSessionAfterSignOut();
  }
}

// Migração única de quem já estava logado antes dos cookies: lê a sessão
// antiga do localStorage e a entrega ao cliente novo, que grava o cookie.
// Sem isso, o primeiro deploy deslogaria Theo e Mote à força.
export function ensureLegacySessionMigrated(): Promise<Session | null> {
  if (typeof window === "undefined") return Promise.resolve(null);

  return legacyMigration.run(async (isCurrent) => {
    const { data } = await supabase.auth.getSession();
    if (!isCurrent()) return null;
    if (data.session) {
      removeLegacyStorage();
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
        removeLegacyStorage();
        return null;
      }
      // Logout no meio do caminho: não entregar a sessão antiga ao
      // cliente novo, senão o cookie renasce depois de apagado.
      if (!isCurrent()) return null;

      const { data: migrated, error } = await supabase.auth.setSession({
        access_token: legacy.access_token,
        refresh_token: legacy.refresh_token,
      });
      if (!isCurrent()) {
        deleteSessionCookies();
        return null;
      }
      if (error || !migrated.session) return null;

      removeLegacyStorage();
      return migrated.session;
    } catch {
      removeLegacyStorage();
      return null;
    }
  });
}
