"use client";

import { useEffect, useRef } from "react";

// Primitivo de diálogo compartilhado (passada de acessibilidade 2026-12-29):
// role/aria-modal, foco inicial dentro, Tab preso no diálogo, Esc fecha e o
// foco volta para o elemento que abriu. Sem fechar clicando no fundo, exceto
// onde já era o comportamento (Lightbox) — isso é decisão de produto.
export function Dialog({
  label,
  onClose,
  children,
  backdropClassName = "fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center bg-black/40",
  panelClassName = "w-full sm:max-w-lg bg-background rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-3 max-h-[90vh] overflow-y-auto",
  closeOnBackdrop = false,
}: {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
  backdropClassName?: string;
  panelClassName?: string;
  closeOnBackdrop?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      const first = panel.querySelector<HTMLElement>(
        'input, select, textarea, button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );
      (first ?? panel).focus();
    }
    return () => previouslyFocused?.focus?.();
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const focusables = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className={backdropClassName}
      onClick={closeOnBackdrop ? onClose : undefined}
      onKeyDown={onKeyDown}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={panelClassName}
        onClick={closeOnBackdrop ? (e) => e.stopPropagation() : undefined}
      >
        {children}
      </div>
    </div>
  );
}

// Botão de fechar padrão dos diálogos: alvo de 44px e nome consistente.
export function DialogCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      aria-label="Fechar"
      onClick={onClose}
      className="-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center text-neutral text-xl leading-none"
    >
      <span aria-hidden="true">×</span>
    </button>
  );
}
