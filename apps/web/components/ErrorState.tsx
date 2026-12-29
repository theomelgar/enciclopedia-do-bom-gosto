"use client";
import { RefreshCw, AlertCircle } from "lucide-react";

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

// Heurística 9 (UX_GUIDELINES.md): todo erro precisa de causa em linguagem simples
// + uma ação concreta de recuperação — nunca tela morta.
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