// Abertura do cadastro rápido a partir de qualquer tela (estados vazios
// úteis, decisão de Theo em 2026-12-29 às 19:45): o AppShell é dono do
// QuickAddSheet; telas pedem a abertura por evento, já com o nome buscado
// e, vindo de uma coleção, o vínculo para a recomendação nascer nela.
export interface QuickAddRequest {
  initialName?: string;
  collectionId?: string;
}

export const QUICK_ADD_EVENT = "ebg:quick-add";

export function openQuickAdd(request: QuickAddRequest = {}) {
  window.dispatchEvent(new CustomEvent<QuickAddRequest>(QUICK_ADD_EVENT, { detail: request }));
}
