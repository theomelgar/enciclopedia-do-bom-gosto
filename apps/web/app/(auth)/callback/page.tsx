"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase-client";
import { confirmPendingMagicLink } from "@/lib/last-login-method";
import { Skeleton, Spinner } from "@/components/Skeleton";

// Supabase-js processa o token da URL automaticamente (detectSessionInUrl, default true).
// Link já usado/expirado volta com erro na URL (hash ou query) — tratamos aqui para
// nunca deixar a pessoa presa numa tela de espera sem saída.
export default function CallbackPage() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const authError =
      params.get("error") ??
      params.get("error_code") ??
      hashParams.get("error") ??
      hashParams.get("error_code");

    if (authError) {
      setFailed(true);
      return;
    }

    let settled = false;
    const goHome = () => {
      if (settled) return;
      settled = true;
      // Confirma o pendente marcado no envio do link: só agora, com
      // sessão de fato, ele vira o último método (Theo, 2026-12-30).
      confirmPendingMagicLink();
      router.replace("/home");
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) goHome();
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (data.session) goHome();
      else if (error) setFailed(true);
    });

    // Se nenhuma sessão aparecer, o link provavelmente já foi usado ou expirou.
    const timeout = window.setTimeout(() => {
      if (!settled) setFailed(true);
    }, 8000);

    return () => {
      window.clearTimeout(timeout);
      sub.subscription.unsubscribe();
    };
  }, [router]);

  if (failed) {
    return (
      <main id="conteudo" tabIndex={-1} className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <h1 className="font-display text-xl text-primary-accent">Este link não funcionou</h1>
        <p className="max-w-sm text-sm text-neutral">
          Ele pode ter expirado ou já ter sido usado. Peça um novo link para entrar.
        </p>
        <Link
          href="/login"
          className="rounded-xl bg-primary px-5 py-3 text-sm font-medium text-white active:scale-[0.98] transition-transform"
        >
          Pedir novo link
        </Link>
      </main>
    );
  }

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen flex flex-col items-center justify-center gap-5 bg-background p-6">
      <div role="status" aria-label="Entrando" className="flex w-full max-w-sm flex-col items-center gap-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <span className="inline-flex items-center gap-2 text-sm text-neutral">
          <Spinner />
          Entrando...
        </span>
      </div>
    </main>
  );
}
