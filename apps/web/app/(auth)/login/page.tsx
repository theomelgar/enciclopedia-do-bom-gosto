"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ensureLegacySessionMigrated, supabase } from "@/lib/supabase-client";
import { Spinner } from "@/components/Skeleton";

// Fluxo: API_SPEC.md §Auth. Senha é o método primário (sessão simples, sem depender
// de deliverability de e-mail); magic link segue como opção secundária.
function safeNextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/home";
  if (["/login", "/callback", "/update-password"].includes(next.split("?")[0])) return "/home";
  return next;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showMagicLink, setShowMagicLink] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  // Primeiro acesso depois da troca para cookies: se ainda houver sessão
  // antiga no localStorage, migra e entra sem pedir login de novo.
  useEffect(() => {
    let cancelled = false;
    ensureLegacySessionMigrated().then(async (session) => {
      if (cancelled || !session) return;
      // Só entra com sessão de fato no cookie, nunca com base no
      // resultado guardado da migração: depois do logout esse cache
      // mandava para /home sem cookie e o middleware devolvia para
      // /login, em loop (Theo, 2026-12-30).
      const { data } = await supabase.auth.getSession();
      if (!cancelled && data.session) router.replace(safeNextPath());
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setStatus("error");
      return;
    }
    router.push(safeNextPath());
  }

  async function handleForgotPassword() {
    if (!email) {
      setError("Digite seu e-mail acima primeiro.");
      setStatus("error");
      return;
    }
    setStatus("sending");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/update-password`,
    });
    setStatus(error ? "error" : "sent");
    if (error) setError(error.message);
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/callback` },
    });
    setStatus(error ? "error" : "sent");
  }

  async function handlePasskeyLogin() {
    setStatus("sending");
    setError("");
    const { error } = await supabase.auth.signInWithPasskey();
    if (error) {
      setError(error.message);
      setStatus("error");
      return;
    }
    router.push(safeNextPath());
  }
  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen flex flex-col items-center justify-center p-6 gap-6 bg-background">
      <h1 className="font-display text-2xl text-primary-accent">Enciclopédia do Bom Gosto</h1>

      {status === "sent" ? (
        <p role="status" className="text-center text-text">
          Link enviado pra <strong>{email}</strong>. Confira sua caixa de entrada.
        </p>
      ) : !showMagicLink ? (
        <form onSubmit={handlePasswordLogin} className="flex flex-col gap-3 w-full max-w-sm">
          <button
            type="button"
            onClick={handlePasskeyLogin}
            disabled={status === "sending"}
            className="rounded-xl bg-surface text-text py-3 font-medium border border-neutral/75 disabled:opacity-60"
          >
            Entrar com passkey
          </button>
          <div className="text-center text-neutral text-xs">ou</div>
          <label className="sr-only" htmlFor="login-email">E-mail</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-text placeholder:text-neutral"
          />
          <label className="sr-only" htmlFor="login-password">Senha</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-text placeholder:text-neutral"
          />
          <button
            type="submit"
            disabled={status === "sending"}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-white py-3 font-medium disabled:opacity-60"
          >
            {status === "sending" && <Spinner />}{status === "sending" ? "Entrando..." : "Entrar"}
          </button>
          {status === "error" && <p role="alert" className="text-destructive text-sm">{error}</p>}
          <button
            type="button"
            onClick={() => { setShowMagicLink(true); setStatus("idle"); setError(""); }}
            className="min-h-11 text-sm text-primary-accent"
          >
            ou receba um link por e-mail
          </button>
          <button
            type="button"
            onClick={handleForgotPassword}
            className="min-h-11 text-sm text-neutral"
          >
            esqueci minha senha
          </button>
        </form>
      ) : (
        <form onSubmit={handleMagicLink} className="flex flex-col gap-3 w-full max-w-sm">
          <label className="sr-only" htmlFor="magic-email">E-mail</label>
          <input
            id="magic-email"
            type="email"
            autoComplete="email"
            required
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-11 rounded-xl border border-neutral/75 bg-surface px-4 py-3 text-text placeholder:text-neutral"
          />
          <button
            type="submit"
            disabled={status === "sending"}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-white py-3 font-medium disabled:opacity-60"
          >
            {status === "sending" && <Spinner />}{status === "sending" ? "Enviando..." : "Entrar com link mágico"}
          </button>
          {status === "error" && (
            <p role="alert" className="text-destructive text-sm">Não deu certo — tenta de novo.</p>
          )}
          <button
            type="button"
            onClick={() => { setShowMagicLink(false); setStatus("idle"); }}
            className="min-h-11 text-sm text-neutral"
          >
            voltar pro login com senha
          </button>
        </form>
      )}
    </main>
  );
}