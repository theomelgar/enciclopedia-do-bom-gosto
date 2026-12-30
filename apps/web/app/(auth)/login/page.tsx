"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { ensureLegacySessionMigrated, supabase } from "@/lib/supabase-client";
import {
  readLastLoginMethod,
  rememberLoginMethod,
  type LoginMethod,
} from "@/lib/last-login-method";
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
  // Último método usado neste navegador: selo oliva no botão e esse botão
  // como principal, como Render/Supabase (referência de Theo, 2026-12-30).
  const [lastMethod, setLastMethod] = useState<LoginMethod | null>(null);

  useEffect(() => {
    setLastMethod(readLastLoginMethod());
  }, []);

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
    rememberLoginMethod("password");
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
    rememberLoginMethod("passkey");
    router.push(safeNextPath());
  }

  const lastUsedBadge = (
    <span className="absolute -top-2.5 right-3.5 rounded-full bg-olive px-2.5 py-[3px] text-xs font-semibold text-white shadow-[0_0_0_3px_rgb(var(--background))]">
      Último usado
    </span>
  );
  const primaryButton =
    "flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border border-primary bg-primary text-[15px] font-semibold text-white disabled:opacity-60";
  const secondaryButton =
    "flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border border-neutral/75 bg-surface text-[15px] font-semibold text-text disabled:opacity-60";
  const inputClass =
    "h-12 w-full rounded-[14px] border border-neutral/75 bg-surface px-4 text-[15px] text-text placeholder:text-neutral";

  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col gap-4 bg-background px-7 pb-7 pt-[72px]"
    >
      {/* Marca como na navbar hoje, só maior e centrada: "Enciclopédia do"
          pequeno em caixa alta espaçada sobre "Bom Gosto." em Fraunces,
          três Os e ponto na mesma cor. Referência de Theo, 2026-12-30. */}
      <h1 className="text-center leading-none">
        <span className="block text-xs font-medium uppercase tracking-[0.18em] text-neutral">
          Enciclopédia do
        </span>
        <span className="mt-1.5 block font-display text-[54px] font-bold leading-none tracking-tight text-text">
          B<span className="text-primary-accent">o</span>m G
          <span className="text-primary-accent">o</span>st
          <span className="text-primary-accent">o</span>
          <span className="text-primary-accent">.</span>
        </span>
      </h1>
      <p className="mb-7 text-center text-sm text-neutral">
        Registre tudo o que você ama.
      </p>

      {status === "sent" ? (
        <p role="status" className="text-center text-text">
          Link enviado pra <strong>{email}</strong>. Confira sua caixa de entrada.
        </p>
      ) : !showMagicLink ? (
        <form onSubmit={handlePasswordLogin} className="flex flex-col gap-4">
          <div className="relative flex">
            <button
              type="button"
              onClick={handlePasskeyLogin}
              disabled={status === "sending"}
              className={lastMethod === "passkey" ? primaryButton : secondaryButton}
            >
              <KeyRound size={18} aria-hidden="true" />
              Entrar com passkey
            </button>
            {lastMethod === "passkey" && lastUsedBadge}
          </div>
          <div className="flex items-center gap-3 text-xs text-neutral" aria-hidden="true">
            <span className="h-px flex-1 bg-neutral/75" />
            ou com e-mail
            <span className="h-px flex-1 bg-neutral/75" />
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium text-text">
            E-mail
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium text-text">
            Senha
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </label>
          <div className="h-1" aria-hidden="true" />
          <div className="relative flex">
            <button
              type="submit"
              disabled={status === "sending"}
              className={lastMethod === null || lastMethod === "password" ? primaryButton : secondaryButton}
            >
              {status === "sending" && <Spinner />}
              {status === "sending" ? "Entrando..." : "Entrar com senha"}
            </button>
            {lastMethod === "password" && lastUsedBadge}
          </div>
          {status === "error" && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="relative flex">
            <button
              type="button"
              onClick={() => { setShowMagicLink(true); setStatus("idle"); setError(""); }}
              className="h-11 w-full text-sm font-medium text-primary-accent"
            >
              Receber link por e-mail
            </button>
            {lastMethod === "magic-link" && lastUsedBadge}
          </div>
          <button
            type="button"
            onClick={handleForgotPassword}
            className="h-11 text-sm font-medium text-neutral"
          >
            Esqueci minha senha
          </button>
        </form>
      ) : (
        <form onSubmit={handleMagicLink} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-[13px] font-medium text-text">
            E-mail
            <input
              id="magic-email"
              type="email"
              autoComplete="email"
              required
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </label>
          <div className="relative flex">
            <button
              type="submit"
              disabled={status === "sending"}
              className={lastMethod === "magic-link" ? primaryButton : secondaryButton}
            >
              {status === "sending" && <Spinner />}
              {status === "sending" ? "Enviando..." : "Entrar com link mágico"}
            </button>
            {lastMethod === "magic-link" && lastUsedBadge}
          </div>
          {status === "error" && (
            <p role="alert" className="text-sm text-destructive">Não deu certo — tenta de novo.</p>
          )}
          <button
            type="button"
            onClick={() => { setShowMagicLink(false); setStatus("idle"); }}
            className="h-11 text-sm font-medium text-neutral"
          >
            Voltar pro login com senha
          </button>
        </form>
      )}
    </main>
  );
}
