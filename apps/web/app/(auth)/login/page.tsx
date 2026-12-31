"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { ensureLegacySessionMigrated, supabase } from "@/lib/supabase-client";
import {
  markPendingMagicLink,
  readLastLoginMethod,
  rememberLoginMethod,
  type LoginMethod,
} from "@/lib/last-login-method";
import { BrandMark } from "@/components/BrandMark";
import { Spinner } from "@/components/Skeleton";

// Fluxo: API_SPEC.md §Auth. Senha é o método primário (sessão simples, sem depender
// de deliverability de e-mail); magic link segue como opção secundária.
function safeNextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/home";
  if (["/login", "/callback", "/update-password"].includes(next.split("?")[0])) return "/home";
  return next;
}

const METHOD_LABEL: Record<LoginMethod, string> = {
  passkey: "passkey",
  password: "e-mail e senha",
  "magic-link": "link por e-mail",
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  // Último método bem-sucedido neste navegador (especificação de Theo,
  // 2026-12-30): com histórico, só esse método abre, com fita oliva e a
  // frase "Da última vez..."; trocar de método apaga fita e frase. Sem
  // histórico, abre o formulário de senha, sem fita. O método começa
  // nulo para não piscar o formulário errado na hidratação.
  const [lastMethod, setLastMethod] = useState<LoginMethod | null>(null);
  const [method, setMethod] = useState<LoginMethod | null>(null);
  const [switched, setSwitched] = useState(false);

  useEffect(() => {
    const last = readLastLoginMethod();
    setLastMethod(last);
    setMethod(last ?? "password");
  }, []);

  function switchMethod(next: LoginMethod) {
    setMethod(next);
    setSwitched(true);
    setStatus("idle");
    setError("");
  }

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
    if (!error) markPendingMagicLink();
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

  const primaryButton =
    "flex h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-primary bg-primary text-[15px] font-semibold text-white disabled:opacity-60";
  const inputClass =
    "h-12 w-full rounded-xl border border-neutral/75 bg-background px-4 text-[15px] text-text placeholder:text-neutral";
  const linkClass = "flex h-11 items-center justify-center text-sm font-medium text-primary-accent";

  const showHistory = lastMethod !== null && !switched;

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen bg-background">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-10 px-7 py-8">
        <h1>
          <BrandMark variant="login" />
        </h1>

        <section className="relative rounded-2xl bg-surface px-[22px] pb-[22px] pt-7">
          {showHistory && (
            <span
              aria-hidden="true"
              className="absolute -top-1.5 right-6 h-[54px] w-[22px] bg-olive"
              style={{
                clipPath:
                  "polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)",
              }}
            />
          )}
          {method === null ? (
            <div aria-hidden="true" className="min-h-[180px]" />
          ) : status === "sent" ? (
            <p role="status" className="text-center text-text">
              Link enviado pra <strong>{email}</strong>. Confira sua caixa de entrada.
            </p>
          ) : (
            <>
              <h2 className="font-display text-2xl font-light text-text">
                {lastMethod
                  ? "Que bom ter você de volta."
                  : "Entre na sua enciclopédia."}
              </h2>
              {showHistory && (
                <p className="mt-1 text-sm text-neutral">
                  Da última vez, você entrou com {METHOD_LABEL[lastMethod]}.
                </p>
              )}

              {method === "passkey" && (
                <div className="mt-6 flex flex-col gap-4">
                  <button
                    type="button"
                    onClick={handlePasskeyLogin}
                    disabled={status === "sending"}
                    className={primaryButton}
                  >
                    {status === "sending" ? <Spinner /> : <KeyRound size={18} aria-hidden="true" />}
                    Entrar com passkey
                  </button>
                  {status === "error" && (
                    <p role="alert" className="text-sm text-destructive">{error}</p>
                  )}
                </div>
              )}

              {method === "password" && (
                <form onSubmit={handlePasswordLogin} className="mt-6 flex flex-col gap-4">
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
                  <button type="submit" disabled={status === "sending"} className={primaryButton}>
                    {status === "sending" && <Spinner />}
                    {status === "sending" ? "Entrando..." : "Entrar"}
                  </button>
                  {status === "error" && (
                    <p role="alert" className="text-sm text-destructive">{error}</p>
                  )}
                </form>
              )}

              {method === "magic-link" && (
                <form onSubmit={handleMagicLink} className="mt-6 flex flex-col gap-4">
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
                  <button type="submit" disabled={status === "sending"} className={primaryButton}>
                    {status === "sending" && <Spinner />}
                    {status === "sending" ? "Enviando..." : "Entrar com link mágico"}
                  </button>
                  {status === "error" && (
                    <p role="alert" className="text-sm text-destructive">
                      Não deu certo — tenta de novo.
                    </p>
                  )}
                </form>
              )}
            </>
          )}
        </section>

        {method !== null && status !== "sent" && (
          <nav aria-label="Outras formas de entrar" className="flex flex-col">
            {method === "passkey" && (
              <button type="button" onClick={() => switchMethod("password")} className={linkClass}>
                Entrar com e-mail e senha
              </button>
            )}
            {method === "password" && (
              <>
                <button type="button" onClick={() => switchMethod("passkey")} className={linkClass}>
                  Usar passkey
                </button>
                <button type="button" onClick={() => switchMethod("magic-link")} className={linkClass}>
                  Receber um link por e-mail
                </button>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="flex h-11 items-center justify-center text-sm font-medium text-neutral"
                >
                  Esqueci minha senha
                </button>
              </>
            )}
            {method === "magic-link" && (
              <>
                <button type="button" onClick={() => switchMethod("password")} className={linkClass}>
                  Entrar com e-mail e senha
                </button>
                <button type="button" onClick={() => switchMethod("passkey")} className={linkClass}>
                  Usar passkey
                </button>
              </>
            )}
          </nav>
        )}
      </div>
    </main>
  );
}
