import type { KeyboardEvent } from "react";

// Tabs ARIA completas (Theo aprovou em 2026-12-29): tablist/tab/tabpanel
// com ativação automática — setas movem o foco e já trocam a aba,
// Home/End vão à primeira/última. Só a aba ativa entra na ordem do Tab
// (tabIndex 0); as outras ficam com -1 e são alcançadas pelas setas.
export function tabId(prefix: string, key: string) {
  return `${prefix}-tab-${key}`;
}

export function tabPanelId(prefix: string, key: string) {
  return `${prefix}-panel-${key}`;
}

export function onTabListKeyDown<T extends string>(
  event: KeyboardEvent<HTMLElement>,
  keys: readonly T[],
  select: (key: T) => void,
) {
  const tabs = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'),
  );
  const current = tabs.indexOf(document.activeElement as HTMLElement);
  if (current < 0) return;

  let next: number | null = null;
  if (event.key === "ArrowRight") next = (current + 1) % keys.length;
  else if (event.key === "ArrowLeft")
    next = (current - 1 + keys.length) % keys.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = keys.length - 1;
  if (next === null) return;

  event.preventDefault();
  select(keys[next]);
  tabs[next]?.focus();
}
