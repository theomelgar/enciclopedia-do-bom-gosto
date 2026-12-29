"use client";
import { Plus } from "lucide-react";

interface EmptyStateProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

// Estados vazios úteis (decisão de Theo em 2026-12-29 às 19:45, pendência
// aprovada uma a uma para o PR #8): busca sem resultado sugere criar o
// item na hora, coleção vazia convida a adicionar — nada de tela morta.
// Mesmo desenho calmo do ErrorState: mensagem em linguagem simples e uma
// ação concreta, alvo de 44px, ícone lucide sempre com texto.
export function EmptyState({ message, actionLabel, onAction, secondaryLabel, onSecondary }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl bg-surface px-4 py-6 text-center">
      <p className="text-sm text-text">{message}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-white active:scale-[0.98]"
        >
          <Plus size={16} aria-hidden="true" /> {actionLabel}
        </button>
      )}
      {secondaryLabel && onSecondary && (
        <button
          type="button"
          onClick={onSecondary}
          className="flex min-h-11 items-center px-3 text-sm font-medium text-primary-accent"
        >
          {secondaryLabel}
        </button>
      )}
    </div>
  );
}
