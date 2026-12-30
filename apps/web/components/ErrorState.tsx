"use client";
import { RefreshCw, AlertCircle } from "lucide-react";

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

// Heurística 9 (UX_GUIDELINES.md): todo erro precisa de causa em linguagem simples
// + uma ação concreta de recuperação — nunca tela morta.
// Refetch falhou mas há dado em cache na tela (Theo, 2026-12-29): aviso
// discreto sem esconder o conteúdo — a pessoa sabe que pode estar velho.
export function StaleDataNotice({ onRetry }: { onRetry?: () => void }) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-surface px-4 py-2 text-sm text-neutral">
      <AlertCircle size={16} aria-hidden="true" className="shrink-0 text-destructive" />
      <span>Não deu pra atualizar agora; o que está na tela pode estar desatualizado.</span>
      {onRetry && (
        <button onClick={onRetry} className="flex min-h-11 items-center gap-1.5 px-2 font-medium text-primary-accent">
          <RefreshCw size={14} aria-hidden="true" /> Tentar de novo
        </button>
      )}
    </div>
  );
}

export function ErrorState({ message = "Algo não carregou. Confira sua conexão e tente de novo.", onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 rounded-xl bg-surface px-4 py-6 text-center">
      <AlertCircle size={22} aria-hidden="true" className="text-destructive" />
      <p className="text-sm text-text">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex min-h-11 items-center gap-1.5 px-3 text-sm text-primary-accent font-medium mt-1"
        >
          <RefreshCw size={14} aria-hidden="true" /> Tentar de novo
        </button>
      )}
    </div>
  );
}